import { randomUUID } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import type { Sql } from "postgres";
import { Server, type Socket } from "socket.io";
import { z } from "zod";
import { KINDS, REACTIONS, type Bidder, type ClientEvents, type Reply, type ServerEvents } from "../lib/messages.ts";
import { accountRoutes, personName } from "./accounts.ts";
import { bidsOf, block, deleteItem, isAdmin, listChats, listItems, listPeople, openChat, overview, putOnSale, saveItem } from "./admin.ts";
import { claimsOf, forgetSales, keepClaims, lotsOf, openDue, ownedBy, placeBid, readBoard, readLot, readSold, settleDue, SOLD_SHOWN, type Closed } from "./auction.ts";
import { clusterOver } from "./cluster.ts";
import { clearChat, forgetOld, react, readChat, removeMessage, say } from "./chat.ts";
import { demoBid, demosAt, seatDemos } from "./demo.ts";
import { cookieFor, createSession, deleteExpired, endSession, findGuest, livingSessions, rename, renewSession, secretFrom, takenPaddles, readMe, takePaddle, type Guest } from "./guests.ts";
import { Limit, triesLeft } from "./limit.ts";
import { readPicture } from "./pictures.ts";

const SOCKETS_PER_GUEST = 5;
const PADDLES_SHOWN = 60;
const RESULTS = 40; // on the results page

type Data = { guest: string; session: string; me: Bidder | null };
type BetweenServers = { person: (id: string) => void };
type Io = Server<ClientEvents, ServerEvents, BetweenServers, Data>;
type S = Socket<ClientEvents, ServerEvents, BetweenServers, Data>;

// strictObject: a message with anything extra in it is refused, not trimmed.
const words = (most: number) => z.string().max(400).transform((s) => s.normalize("NFC").replace(/\s+/g, " ").trim()).pipe(z.string().min(1).max(most).regex(/^[^\p{C}]*$/u));
const slug = z.string().regex(/^[a-z-]{1,40}$/);
const shapes = {
  "clock:read": z.strictObject({}),
  "paddle:taken": z.strictObject({}),
  "board:join": z.strictObject({}),
  "guest:join": z.strictObject({
    name: personName,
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
  "me:rename": z.strictObject({ name: personName }),
  "me:items": z.strictObject({}),
  "admin:overview": z.strictObject({}),
  "admin:items": z.strictObject({}),
  "admin:save": z.strictObject({
    slug: slug.nullable(),
    title: words(60),
    kind: z.enum(KINDS),
    made: words(60),
    condition: words(80),
    startCents: z.int().min(100).max(50_000_000),
    stepCents: z.int().min(100).max(1_000_000),
    runSeconds: z.int().min(60).max(7 * 86_400),
    again: z.boolean(),
  }),
  "admin:sale": z.strictObject({ slug, on: z.boolean() }),
  "admin:delete": z.strictObject({ slug }),
  "admin:people": z.strictObject({ search: z.string().max(100).transform((s) => s.trim()) }),
  "admin:person": z.strictObject({ id: z.uuid() }),
  "admin:block": z.strictObject({ id: z.uuid(), on: z.boolean() }),
  "admin:chats": z.strictObject({}),
  "admin:chat": z.strictObject({ item: slug }),
  "admin:remove": z.strictObject({ id: z.uuid() }),
  "admin:clear": z.strictObject({ item: slug }),
};
type Shapes = typeof shapes;
type Event = keyof Shapes;

const isEvent = (event: unknown): event is Event => typeof event === "string" && Object.hasOwn(shapes, event);
const BOARD = "board";
const itemRoom = (item: string) => `item:${item}`;
const chatRoom = (item: string) => `chat:${item}`;
const sessionRoom = (session: string) => `session:${session}`;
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
        await endSession(sql, guest);
        io.in(sessionRoom(guest.session)).disconnectSockets(true);
      }
      return res.writeHead(204, { "Set-Cookie": cookieFor("") }).end();
    }
    if (req.method !== "POST") return res.writeHead(405).end();
    if (guest?.blocked) return res.writeHead(403, { "Content-Type": "application/json" }).end(JSON.stringify({ reason: "blocked" }));
    if (!guest && !limits.sessions.allows(addressOf(req))) return res.writeHead(429).end();

    if (guest) await renewSession(sql, guest);
    res.writeHead(200, { "Content-Type": "application/json", "Set-Cookie": cookieFor(guest ? secret : await createSession(sql)) });
    return res.end(JSON.stringify({ me: guest?.me ?? null, account: guest?.account ?? null }));
  }

  const accounts = accountRoutes(sql, {
    async signedIn(account, was, items) {
      for (const closed of await keepClaims(sql, account)) await announce(closed);
      for (const item of new Set(items)) {
        // The same lot, now with the account's name and paddle on the bids.
        const lot = await readLot(sql, item);
        if (lot) io.to(itemRoom(item)).emit("lot:opened", lot);
        await tellBoard(item);
      }
      if (was) io.in(guestRoom(was)).disconnectSockets(true); // the other windows come back with the new session
    },
    signedOut: (account) => io.in(guestRoom(account)).disconnectSockets(true),
    changed: updateWindows,
    itemChanged,
  });

  async function picture(res: ServerResponse, id: string | undefined) {
    const picture = z.uuid().safeParse(id).success && (await readPicture(sql, id!));
    if (!picture) return res.writeHead(404).end();
    // It came from a visitor, so it may be shown and nothing else.
    res.writeHead(200, { "Content-Type": picture.type, "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox" });
    return res.end(picture.bytes);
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
    const [, page, item, more] = req.url!.split("/");
    const own = page !== "account" || fromOwnPage(req);
    const answer = !own ? res.writeHead(403).end() : page === "account" ? accounts.handle(req, res, addressOf(req), item, more) : page === "pictures" ? picture(res, item) : page === "session" ? session(req, res) : page === "healthz" ? health(res) : page === "lots" || page === "sold" ? read(res, page, item) : res.writeHead(404).end();
    Promise.resolve(answer).catch((error) => {
      console.error(req.url, error);
      if (!res.headersSent) res.writeHead(503);
      res.end();
    });
  });

  const io: Io = new Server(http, {
    adapter: clusterOver(sql),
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
        if (!guest || guest.blocked) return done("no session", false);
        guestOf.set(req, guest);
        done(null, true);
      } catch (error) {
        console.error("connection check failed", error);
        done("failed", false);
      }
    },
  });

  const stillHere = async ({ data: { session } }: S) => (await livingSessions(sql, [session])).has(session);

  /** Every open window, on whichever server. If another server just stopped and does not answer, the ones on this server. */
  const windows = () => io.fetchSockets().catch(() => [...io.sockets.sockets.values()]);

  /** Everyone in each item's room. Someone with two windows open counts once. */
  async function everyone() {
    const rooms = new Map<string, Map<string, Bidder | null>>();
    for (const socket of await windows()) {
      for (const item of itemsOf(socket)) rooms.set(item, (rooms.get(item) ?? new Map()).set(socket.data.guest, socket.data.me));
    }
    return rooms;
  }

  async function tellPeople(item: string) {
    const people = (await everyone()).get(item) ?? new Map<string, Bidder | null>();
    const bidders = [...people.values()].filter((me) => me !== null).slice(0, PADDLES_SHOWN);
    io.to(itemRoom(item)).emit("room:people", { item, count: people.size, bidders, demo: demosAt(demos, item).map(({ name, paddle }) => ({ name, paddle })) });
    io.to(BOARD).emit("board:people", { item, count: people.size });
  }

  async function tellBoard(item: string) {
    const [lot] = await readBoard(sql, item);
    if (lot) io.to(BOARD).emit("board:lot", lot);
  }

  /** A lot has closed, went to the next bidder, or is settled for good. */
  async function announce(closed: Closed) {
    io.to(itemRoom(closed.item)).emit("lot:closed", closed);
    await tellBoard(closed.item);
    if (closed.winner && !closed.claimUntil) io.to(BOARD).emit("board:sold", (await readSold(sql, 1, closed.lot))[0]!);
  }

  /** Reads this person again, for every window they have open. */
  async function updateWindows(guest: string) {
    io.serverSideEmit("person", guest);
    await updateHere(guest);
  }

  async function updateHere(guest: string) {
    for (const id of io.sockets.adapter.rooms.get(guestRoom(guest)) ?? []) {
      const window = io.sockets.sockets.get(id)!;
      window.data.me = await readMe(sql, guest);
      await Promise.all(itemsOf(window).map(tellPeople));
    }
  }

  const failed = (error: unknown) => console.error("could not tell the room", error);
  io.on("person", (guest) => void updateHere(guest).catch(failed));

  /** An item has new words or numbers, or came on or off sale. */
  async function itemChanged(slug: string) {
    const lot = await readLot(sql, slug);
    if (lot) io.to(itemRoom(slug)).emit("lot:opened", lot);
    io.to(BOARD).emit("board:all", await readBoard(sql));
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

  const itemsOf = (socket: Pick<S, "rooms">) => [...socket.rooms].filter((room) => room.startsWith("item:")).map((room) => room.slice(5));

  // The guest always comes from the socket's session, never from the message.
  const actions: { [E in Event]: (socket: S, message: z.output<Shapes[E]>) => Promise<Reply> | Reply } = {
    "clock:read": () => ({ ok: true, now: Date.now() }),

    "guest:join": async (socket, bidder) => {
      if (!(await triesLeft(sql, `paddle ${addressOf(socket.request)}`, 30, 24 * 60))) return { ok: false, reason: "slow-down" }; // there are only 999
      const reason = await takePaddle(sql, socket.data.guest, bidder);
      if (reason) return { ok: false, reason };
      await updateWindows(socket.data.guest); // every window this guest has open now holds the same paddle
      return { ok: true };
    },

    "paddle:taken": async () => ({ ok: true, taken: await takenPaddles(sql) }),

    "board:join": async (socket) => {
      if (!(await stillHere(socket))) return { ok: false, reason: "signed-out" };
      await socket.join(BOARD);
      const { guest } = socket.data;
      const [lots, mine, sold, claims, rooms] = await Promise.all([readBoard(sql), lotsOf(sql, guest), readSold(sql, SOLD_SHOWN), claimsOf(sql, guest), everyone()]);
      return { ok: true, lots, mine, sold, claims, people: Object.fromEntries(lots.map(({ item }) => [item, rooms.get(item)?.size ?? 0])) };
    },

    "lot:join": async (socket, { item }) => {
      if (!(await stillHere(socket))) return { ok: false, reason: "signed-out" };
      if (!(await readLot(sql, item))) return { ok: false, reason: "not-found" };
      await socket.join(itemRoom(item));
      await tellPeople(item);
      // Read after joining: a bid in between arrives twice rather than never.
      return { ok: true, state: (await readLot(sql, item))! };
    },

    "lot:leave": async (socket, { item }) => {
      if (socket.rooms.has(itemRoom(item))) {
        await socket.leave(itemRoom(item));
        await tellPeople(item);
      }
      return { ok: true };
    },

    "chat:join": async (socket, { item }) => {
      if (!(await stillHere(socket))) return { ok: false, reason: "signed-out" };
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

    "me:rename": async (socket, { name }) => {
      if (!(await stillHere(socket))) return { ok: false, reason: "signed-out" };
      await rename(sql, socket.data.guest, name);
      await updateWindows(socket.data.guest);
      return { ok: true };
    },

    "me:items": async (socket) => {
      if (!(await stillHere(socket))) return { ok: false, reason: "signed-out" };
      return { ok: true, items: await ownedBy(sql, socket.data.guest) };
    },

    "admin:overview": async () => ({ ok: true, overview: await overview(sql, (await online()).size) }),

    "admin:items": async () => ({ ok: true, items: await listItems(sql) }),

    "admin:save": async (_, item) => {
      const slug = await saveItem(sql, item);
      if (!slug) return { ok: false, reason: "not-found" };
      await itemChanged(slug);
      return { ok: true, slug };
    },

    "admin:sale": async (_, { slug, on }) => {
      const reason = await putOnSale(sql, slug, on);
      if (reason) return { ok: false, reason };
      await itemChanged(slug);
      return { ok: true };
    },

    "admin:delete": async (_, { slug }) => {
      const reason = await putOnSale(sql, slug, false);
      if (reason) return { ok: false, reason };
      await itemChanged(slug); // whoever is in the room sees it end
      await deleteItem(sql, slug);
      return { ok: true };
    },

    "admin:people": async (_, { search }) => ({ ok: true, people: await listPeople(sql, search, await online()) }),

    "admin:person": async (_, { id }) => {
      const [items, bids] = await Promise.all([ownedBy(sql, id), bidsOf(sql, id)]);
      return { ok: true, items, bids };
    },

    "admin:block": async (_, { id, on }) => {
      const reason = await block(sql, id, on);
      if (reason) return { ok: false, reason };
      io.in(guestRoom(id)).disconnectSockets(true);
      return { ok: true };
    },

    "admin:chats": async () => ({ ok: true, chats: await listChats(sql) }),

    "admin:chat": async (_, { item }) => ({ ok: true, messages: await openChat(sql, item) }),

    "admin:remove": async (_, { id }) => {
      const item = await removeMessage(sql, id);
      if (!item) return { ok: false, reason: "not-found" };
      io.to(chatRoom(item)).emit("chat:removed", { item, id });
      return { ok: true };
    },

    "admin:clear": async (_, { item }) => {
      await clearChat(sql, item);
      io.to(chatRoom(item)).emit("chat:cleared", { item });
      return { ok: true };
    },
  };

  const online = async () => new Set((await windows()).map((s) => s.data.guest));

  async function act<E extends Event>(event: E, socket: S, message: unknown): Promise<Reply> {
    const parsed = shapes[event].safeParse(message);
    if (!parsed.success) return { ok: false, reason: "invalid" };
    try {
      if (event.startsWith("admin:") && !((await stillHere(socket)) && (await isAdmin(sql, socket.data.guest)))) return { ok: false, reason: "not-allowed" };
      return await actions[event](socket, parsed.data as z.output<Shapes[E]>);
    } catch (error) {
      console.error(event, error);
      return { ok: false, reason: "failed" };
    }
  }

  io.on("connection", (socket) => {
    const guest = guestOf.get(socket.request);
    if (!guest) return socket.disconnect(true);
    socket.data = { guest: guest.id, session: guest.session, me: guest.me };
    socket.join([guestRoom(guest.id), sessionRoom(guest.session)]);
    if (io.sockets.adapter.rooms.get(guestRoom(guest.id))!.size > SOCKETS_PER_GUEST) return socket.disconnect(true);

    socket.onAny((event: unknown, ...args: unknown[]) => {
      const [message, reply] = args;
      // Our own pages never flood, invent messages or skip the reply, so whoever does is cut off.
      if (!limits.messages.allows(guest.id) || !isEvent(event) || args.length !== 2 || typeof reply !== "function") return socket.disconnect(true);
      act(event, socket, message).then((answer) => reply(answer));
    });

    socket.on("disconnecting", () => {
      const items = itemsOf(socket);
      setImmediate(() => items.forEach((item) => tellPeople(item).catch(failed)));
    });
  });

  async function everySecond() {
    // Every server tries, and whoever is first does the work for all.
    const { count: first } = await sql`update beat set at = clock_timestamp() where at < clock_timestamp() - interval '900 ms'`;
    if (!first) return;
    for (const { closed, guests } of await settleDue(sql)) {
      await announce(closed);
      for (const guest of guests) io.to(guestRoom(guest)).emit("you:claims", await claimsOf(sql, guest));
    }
    const { opened, gone } = await openDue(sql);
    if (gone) io.to(BOARD).emit("board:all", await readBoard(sql));
    for (const item of opened) {
      io.to(itemRoom(item)).emit("lot:opened", (await readLot(sql, item))!);
      await tellBoard(item);
    }
    if (!demos.length) return;
    const rooms = await everyone();
    for (const lot of await readBoard(sql)) {
      const offer = demoBid(lot, demosAt(demos, lot.item), rooms.get(lot.item)?.size ?? 0);
      // A refusal only means that someone was faster.
      if (offer) await bidAs(offer.guest, { id: randomUUID(), lot: offer.lot, cents: offer.cents });
    }
  }

  async function everyMinute() {
    Object.values(limits).forEach((limit) => limit.prune());
    accounts.prune();
    await deleteExpired(sql);
    await forgetOld(sql);
    await forgetSales(sql);
    await sql`delete from relay where at < now() - interval '1 minute'`;
    const sockets = [...io.sockets.sockets.values()];
    const living = await livingSessions(sql, sockets.map((s) => s.data.session));
    sockets.filter((s) => !living.has(s.data.session)).forEach((s) => s.disconnect(true));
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

  // Hosting may have put the server to sleep while nobody was here, so the first visitor finds lots that are open.
  await everySecond();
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
