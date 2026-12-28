import { randomUUID } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import type { Sql } from "postgres";
import { Server, type Socket } from "socket.io";
import { z } from "zod";
import { REACTIONS, type Bidder, type ClientEvents, type Reply, type ServerEvents } from "../lib/messages.ts";
import { closeDue, forgetSales, lotsOf, openDue, placeBid, readBoard, readLot, readSold, SOLD_SHOWN } from "./auction.ts";
import { forgetOld, react, readChat, say } from "./chat.ts";
import { demoBid, demosAt, seatDemos } from "./demo.ts";
import { cookieFor, createGuest, deleteExpired, deleteGuest, findGuest, livingGuests, renewGuest, secretFrom, takenPaddles, takePaddle, type Guest } from "./guests.ts";
import { Limit } from "./limit.ts";

const SOCKETS_PER_GUEST = 5;
const PADDLES_SHOWN = 60;
const RESULTS = 40; // on the results page

type Data = { guest: string; me: Bidder | null };
type Io = Server<ClientEvents, ServerEvents, Record<string, never>, Data>;
type S = Socket<ClientEvents, ServerEvents, Record<string, never>, Data>;

// strictObject: a message with anything extra in it is refused, not trimmed.
const slug = z.string().regex(/^[a-z-]{1,40}$/);
const shapes = {
  "clock:read": z.strictObject({}),
  "paddle:taken": z.strictObject({}),
  "board:join": z.strictObject({}),
  "guest:join": z.strictObject({
    name: z.string().max(80).transform((s) => s.normalize("NFKC").trim()).pipe(z.string().regex(/^[\p{L}\p{N}][\p{L}\p{M}\p{N} .'-]{0,19}$/u)),
    paddle: z.int().min(1).max(999),
  }),
  "lot:join": z.strictObject({ item: slug }),
  "lot:leave": z.strictObject({ item: slug }),
  "chat:join": z.strictObject({ item: slug }),
  "chat:leave": z.strictObject({ item: slug }),
  "chat:send": z.strictObject({
    id: z.uuid(),
    item: slug,
    // No control characters, and none of the invisible ones that turn text around or pile up over other lines.
    text: z.string().max(1000).transform((s) => s.normalize("NFC").replace(/\s+/g, " ").trim()).pipe(z.string().min(1).max(280).regex(/^(?!.*\p{M}{4})[^\p{Cc}\p{Cs}\p{Co}\p{Cn}\u061C\u200E\u200F\u202A-\u202E\u2060-\u2069\uFEFF]*$/u)),
    reply: z.uuid().nullable(),
  }),
  "chat:react": z.strictObject({ id: z.uuid(), reaction: z.enum(REACTIONS), on: z.boolean() }),
  "bid:place": z.strictObject({ id: z.uuid(), lot: z.int().min(1).max(2 ** 31 - 1), cents: z.int().min(1).max(100_000_000) }),
};
type Shapes = typeof shapes;
type Event = keyof Shapes;

const isEvent = (event: unknown): event is Event => typeof event === "string" && Object.hasOwn(shapes, event);
const BOARD = "board";
const itemRoom = (item: string) => `item:${item}`;
const chatRoom = (item: string) => `chat:${item}`;
const guestRoom = (guest: string) => `guest:${guest}`;

/** Browsers let any site call this server and attach nothing we can trust but Origin, so only our own pages pass. */
function fromOwnPage({ headers: { origin, host } }: IncomingMessage) {
  return !!origin && URL.canParse(origin) && new URL(origin).host === host;
}

/** Caddy is the only way in, and it writes the visitor's address last. */
const addressOf = (req: IncomingMessage) => String(req.headers["x-forwarded-for"] ?? req.socket.remoteAddress).split(",").at(-1)!.trim();

export async function startServer(sql: Sql, port: number, { demo = false } = {}) {
  const demos = demo ? await seatDemos(sql) : [];
  const limits = {
    sessions: new Limit(0.2, 20), // new sessions per address
    connections: new Limit(1, 30), // sockets opened per address
    messages: new Limit(20, 40), // per guest
    bids: new Limit(5, 5), // per guest
    chat: new Limit(0.5, 5), // messages written, per guest
    reactions: new Limit(2, 10), // per guest
  };
  const guestOf = new WeakMap<IncomingMessage, Guest>();

  async function session(req: IncomingMessage, res: ServerResponse) {
    if (!fromOwnPage(req)) return res.writeHead(403).end();
    const secret = secretFrom(req.headers.cookie);
    const guest = await findGuest(sql, secret);
    res.setHeader("Cache-Control", "no-store");

    if (req.method === "DELETE") {
      if (guest) {
        await deleteGuest(sql, guest.id);
        io.in(guestRoom(guest.id)).disconnectSockets(true);
      }
      return res.writeHead(204, { "Set-Cookie": cookieFor("") }).end();
    }
    if (req.method !== "POST") return res.writeHead(405).end();
    if (!guest && !limits.sessions.allows(addressOf(req))) return res.writeHead(429).end();

    if (guest) await renewGuest(sql, guest.id);
    res.writeHead(200, { "Content-Type": "application/json", "Set-Cookie": cookieFor(guest ? secret : await createGuest(sql)) });
    return res.end(JSON.stringify({ me: guest?.me ?? null }));
  }

  async function health(res: ServerResponse) {
    await sql`select 1`;
    res.end("ok");
  }

  /** For the web server, which draws the first view of a page. Caddy does not pass these on to visitors. */
  async function read(res: ServerResponse, page: string, item: string | undefined) {
    const body = page === "sold" ? await readSold(sql, item === "all" ? RESULTS : SOLD_SHOWN) : item ? await readLot(sql, item) : await readBoard(sql);
    res.writeHead(body ? 200 : 404, { "Content-Type": "application/json" }).end(JSON.stringify(body ?? null));
  }

  const http = createServer((req, res) => {
    const [, page, item] = req.url!.split("/");
    const answer = page === "session" ? session(req, res) : page === "healthz" ? health(res) : page === "lots" || page === "sold" ? read(res, page, item) : res.writeHead(404).end();
    Promise.resolve(answer).catch((error) => {
      console.error(req.url, error);
      if (!res.headersSent) res.writeHead(503);
      res.end();
    });
  });

  const io: Io = new Server(http, {
    transports: ["websocket"],
    serveClient: false,
    maxHttpBufferSize: 4096,
    connectTimeout: 5000,
    // Decided before the socket exists: own page, not too many, and a live session.
    allowRequest: async (req, done) => {
      try {
        if (!fromOwnPage(req)) return done("origin", false);
        if (!limits.connections.allows(addressOf(req))) return done("too many", false);
        const guest = await findGuest(sql, secretFrom(req.headers.cookie));
        if (!guest) return done("no session", false);
        guestOf.set(req, guest);
        done(null, true);
      } catch (error) {
        console.error("connection check failed", error);
        done("failed", false);
      }
    },
  });

  const stillHere = async (guest: string) => (await livingGuests(sql, [guest])).has(guest);

  /** Everyone in an item's room. Someone with two windows open counts once. */
  function peopleIn(item: string) {
    const people = new Map<string, Bidder | null>();
    for (const id of io.sockets.adapter.rooms.get(itemRoom(item)) ?? []) {
      const socket = io.sockets.sockets.get(id);
      if (socket) people.set(socket.data.guest, socket.data.me);
    }
    return people;
  }

  function tellPeople(item: string) {
    const people = peopleIn(item);
    const bidders = [...people.values()].filter((me) => me !== null).slice(0, PADDLES_SHOWN);
    io.to(itemRoom(item)).emit("room:people", { item, count: people.size, bidders, demo: demosAt(demos, item).map(({ name, paddle }) => ({ name, paddle })) });
    io.to(BOARD).emit("board:people", { item, count: people.size });
  }

  async function tellBoard(item: string) {
    const [lot] = await readBoard(sql, item);
    if (lot) io.to(BOARD).emit("board:lot", lot);
  }

  /** The one way to bid, for people and demo bidders alike. */
  async function bidAs(guest: string, message: { id: string; lot: number; cents: number }): Promise<Reply> {
    const result = await placeBid(sql, guest, message);
    if ("refused" in result) return { ok: false, reason: result.refused };
    if ("accepted" in result) {
      const { outbid, ...news } = result.accepted;
      io.to(itemRoom(news.item)).emit("bid:accepted", { lot: message.lot, ...news });
      if (outbid) io.to(guestRoom(outbid)).emit("you:outbid", { lot: message.lot, item: news.item, cents: message.cents });
      await tellBoard(news.item);
    }
    return { ok: true };
  }

  const itemsOf = (socket: S) => [...socket.rooms].filter((room) => room.startsWith("item:")).map((room) => room.slice(5));

  // The guest always comes from the socket's session, never from the message.
  const actions: { [E in Event]: (socket: S, message: z.output<Shapes[E]>) => Promise<Reply> | Reply } = {
    "clock:read": () => ({ ok: true, now: Date.now() }),

    "guest:join": async (socket, bidder) => {
      const reason = await takePaddle(sql, socket.data.guest, bidder);
      if (reason) return { ok: false, reason };
      // Every window this guest has open now holds the same paddle.
      for (const id of io.sockets.adapter.rooms.get(guestRoom(socket.data.guest)) ?? []) {
        const window = io.sockets.sockets.get(id)!;
        window.data.me = bidder;
        itemsOf(window).forEach(tellPeople);
      }
      return { ok: true };
    },

    "paddle:taken": async () => ({ ok: true, taken: await takenPaddles(sql) }),

    "board:join": async (socket) => {
      if (!(await stillHere(socket.data.guest))) return { ok: false, reason: "signed-out" };
      await socket.join(BOARD);
      const [lots, mine, sold] = await Promise.all([readBoard(sql), lotsOf(sql, socket.data.guest), readSold(sql, SOLD_SHOWN)]);
      return { ok: true, lots, mine, sold, people: Object.fromEntries(lots.map(({ item }) => [item, peopleIn(item).size])) };
    },

    "lot:join": async (socket, { item }) => {
      if (!(await stillHere(socket.data.guest))) return { ok: false, reason: "signed-out" };
      if (!(await readLot(sql, item))) return { ok: false, reason: "not-found" };
      await socket.join(itemRoom(item));
      tellPeople(item);
      // Read after joining: a bid in between arrives twice rather than never.
      return { ok: true, state: (await readLot(sql, item))! };
    },

    "lot:leave": async (socket, { item }) => {
      if (socket.rooms.has(itemRoom(item))) {
        await socket.leave(itemRoom(item));
        tellPeople(item);
      }
      return { ok: true };
    },

    "chat:join": async (socket, { item }) => {
      if (!(await stillHere(socket.data.guest))) return { ok: false, reason: "signed-out" };
      if (!(await readLot(sql, item))) return { ok: false, reason: "not-found" };
      await socket.join(chatRoom(item));
      return { ok: true, messages: await readChat(sql, item) };
    },

    "chat:leave": async (socket, { item }) => {
      await socket.leave(chatRoom(item));
      return { ok: true };
    },

    "chat:send": async (socket, message) => {
      if (!socket.rooms.has(chatRoom(message.item))) return { ok: false, reason: "not-found" };
      if (!limits.chat.allows(socket.data.guest)) return { ok: false, reason: "slow-down" };
      const result = await say(sql, socket.data.guest, message);
      if ("refused" in result) return { ok: false, reason: result.refused };
      if ("said" in result) io.to(chatRoom(message.item)).emit("chat:message", { item: message.item, message: result.said });
      return { ok: true };
    },

    "chat:react": async (socket, message) => {
      if (!limits.reactions.allows(socket.data.guest)) return { ok: false, reason: "slow-down" };
      const items = [...socket.rooms].filter((room) => room.startsWith("chat:")).map((room) => room.slice(5));
      const result = await react(sql, socket.data.guest, message, items);
      if ("refused" in result) return { ok: false, reason: result.refused };
      io.to(chatRoom(result.item)).emit("chat:reactions", { item: result.item, id: message.id, reactions: result.reactions });
      return { ok: true };
    },

    "bid:place": async (socket, message) => {
      const { guest } = socket.data;
      if (!limits.bids.allows(guest)) return { ok: false, reason: "slow-down" };
      return bidAs(guest, message);
    },
  };

  async function act<E extends Event>(event: E, socket: S, message: unknown): Promise<Reply> {
    const parsed = shapes[event].safeParse(message);
    if (!parsed.success) return { ok: false, reason: "invalid" };
    try {
      return await actions[event](socket, parsed.data as z.output<Shapes[E]>);
    } catch (error) {
      console.error(event, error);
      return { ok: false, reason: "failed" };
    }
  }

  io.on("connection", (socket) => {
    const guest = guestOf.get(socket.request);
    if (!guest) return socket.disconnect(true);
    socket.data = { guest: guest.id, me: guest.me };
    socket.join(guestRoom(guest.id));
    if (io.sockets.adapter.rooms.get(guestRoom(guest.id))!.size > SOCKETS_PER_GUEST) return socket.disconnect(true);

    socket.onAny((event: unknown, ...args: unknown[]) => {
      const [message, reply] = args;
      // Our own pages never flood, invent messages or skip the reply, so whoever does is cut off.
      if (!limits.messages.allows(guest.id) || !isEvent(event) || args.length !== 2 || typeof reply !== "function") return socket.disconnect(true);
      act(event, socket, message).then((answer) => reply(answer));
    });

    socket.on("disconnecting", () => {
      const items = itemsOf(socket);
      setImmediate(() => items.forEach(tellPeople));
    });
  });

  async function everySecond() {
    for (const closed of await closeDue(sql)) {
      io.to(itemRoom(closed.item)).emit("lot:closed", closed);
      await tellBoard(closed.item);
      if (closed.winner) io.to(BOARD).emit("board:sold", (await readSold(sql, 1, closed.lot))[0]!);
    }
    for (const item of await openDue(sql)) {
      io.to(itemRoom(item)).emit("lot:opened", (await readLot(sql, item))!);
      await tellBoard(item);
    }
    if (!demos.length) return;
    for (const lot of await readBoard(sql)) {
      const offer = demoBid(lot, demosAt(demos, lot.item), peopleIn(lot.item).size);
      // A refusal only means that someone was faster.
      if (offer) await bidAs(offer.guest, { id: randomUUID(), lot: offer.lot, cents: offer.cents });
    }
  }

  async function everyMinute() {
    Object.values(limits).forEach((limit) => limit.prune());
    await deleteExpired(sql);
    await forgetOld(sql);
    await forgetSales(sql);
    const sockets = [...io.sockets.sockets.values()];
    const living = await livingGuests(sql, sockets.map((s) => s.data.guest));
    sockets.filter((s) => !living.has(s.data.guest)).forEach((s) => s.disconnect(true));
  }

  /** Runs a job again and again, never two at once. A failure is logged and the next turn tries again. */
  function repeat(job: () => Promise<void>, ms: number) {
    let running = Promise.resolve();
    let timer: NodeJS.Timeout;
    let stopped = false;
    const run = () => {
      running = job()
        .catch((error) => console.error("job failed", error))
        .then(() => {
          if (!stopped) timer = setTimeout(run, ms);
        });
    };
    run();
    return () => {
      stopped = true;
      clearTimeout(timer);
      return running;
    };
  }

  await new Promise<void>((ready) => http.listen(port, ready));
  const jobs = [repeat(everySecond, 1000), repeat(everyMinute, 60_000)];

  return {
    port: (http.address() as AddressInfo).port,
    everyMinute, // tests do not wait a minute
    async stop() {
      await Promise.all(jobs.map((stop) => stop()));
      await io.close();
    },
  };
}
