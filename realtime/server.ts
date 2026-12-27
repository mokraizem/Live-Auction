import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import type { Sql } from "postgres";
import { Server, type Socket } from "socket.io";
import { z } from "zod";
import type { ClientEvents, Reply, ServerEvents } from "../lib/messages.ts";
import { closeDue, openDue, placeBid, readLot } from "./auction.ts";
import { cookieFor, createGuest, deleteExpired, deleteGuest, findGuest, livingGuests, renewGuest, secretFrom, takePaddle } from "./guests.ts";
import { Limit } from "./limit.ts";

const SOCKETS_PER_GUEST = 5;

type Io = Server<ClientEvents, ServerEvents, Record<string, never>, { guest: string }>;
type S = Socket<ClientEvents, ServerEvents, Record<string, never>, { guest: string }>;

// strictObject: a message with anything extra in it is refused, not trimmed.
const slug = z.string().regex(/^[a-z-]{1,40}$/);
const shapes = {
  "clock:read": z.strictObject({}),
  "guest:join": z.strictObject({
    name: z.string().max(80).transform((s) => s.normalize("NFKC").trim()).pipe(z.string().regex(/^[\p{L}\p{N}][\p{L}\p{M}\p{N} .'-]{0,19}$/u)),
    paddle: z.int().min(1).max(999),
  }),
  "lot:join": z.strictObject({ item: slug }),
  "lot:leave": z.strictObject({ item: slug }),
  "bid:place": z.strictObject({ id: z.uuid(), lot: z.int().min(1).max(2 ** 31 - 1), cents: z.int().min(1).max(100_000_000) }),
};
type Shapes = typeof shapes;
type Event = keyof Shapes;

const isEvent = (event: unknown): event is Event => typeof event === "string" && Object.hasOwn(shapes, event);
const itemRoom = (item: string) => `item:${item}`;
const guestRoom = (guest: string) => `guest:${guest}`;

/** Browsers let any site call this server and attach nothing we can trust but Origin, so only our own pages pass. */
function fromOwnPage({ headers: { origin, host } }: IncomingMessage) {
  return !!origin && URL.canParse(origin) && new URL(origin).host === host;
}

/** Caddy is the only way in, and it writes the visitor's address last. */
const addressOf = (req: IncomingMessage) => String(req.headers["x-forwarded-for"] ?? req.socket.remoteAddress).split(",").at(-1)!.trim();

export async function startServer(sql: Sql, port: number) {
  const limits = {
    sessions: new Limit(0.2, 20), // new sessions per address
    connections: new Limit(1, 30), // sockets opened per address
    messages: new Limit(20, 40), // per guest
    bids: new Limit(5, 5), // per guest
  };
  const guestOf = new WeakMap<IncomingMessage, string>();

  async function session(req: IncomingMessage, res: ServerResponse) {
    if (!fromOwnPage(req)) return res.writeHead(403).end();
    const secret = secretFrom(req.headers.cookie);
    const guest = await findGuest(sql, secret);
    res.setHeader("Cache-Control", "no-store");

    if (req.method === "DELETE") {
      if (guest) {
        await deleteGuest(sql, guest);
        io.in(guestRoom(guest)).disconnectSockets(true);
      }
      return res.writeHead(204, { "Set-Cookie": cookieFor("") }).end();
    }
    if (req.method !== "POST") return res.writeHead(405).end();
    if (!guest && !limits.sessions.allows(addressOf(req))) return res.writeHead(429).end();

    const me = guest ? await renewGuest(sql, guest) : null;
    res.writeHead(200, { "Content-Type": "application/json", "Set-Cookie": cookieFor(guest ? secret : await createGuest(sql)) });
    return res.end(JSON.stringify({ me }));
  }

  async function health(res: ServerResponse) {
    await sql`select 1`;
    res.end("ok");
  }

  const http = createServer((req, res) => {
    const answer = req.url === "/session" ? session(req, res) : req.url === "/healthz" ? health(res) : res.writeHead(404).end();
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
  const tellCount = (item: string) => io.to(itemRoom(item)).emit("room:count", { item, count: io.sockets.adapter.rooms.get(itemRoom(item))?.size ?? 0 });

  // The guest always comes from the socket's session, never from the message.
  const actions: { [E in Event]: (socket: S, message: z.output<Shapes[E]>) => Promise<Reply> | Reply } = {
    "clock:read": () => ({ ok: true, now: Date.now() }),

    "guest:join": async (socket, bidder) => {
      const reason = await takePaddle(sql, socket.data.guest, bidder);
      return reason ? { ok: false, reason } : { ok: true };
    },

    "lot:join": async (socket, { item }) => {
      if (!(await stillHere(socket.data.guest))) return { ok: false, reason: "signed-out" };
      if (!(await readLot(sql, item))) return { ok: false, reason: "not-found" };
      await socket.join(itemRoom(item));
      tellCount(item);
      // Read after joining: a bid in between arrives twice rather than never.
      return { ok: true, state: (await readLot(sql, item))! };
    },

    "lot:leave": async (socket, { item }) => {
      if (socket.rooms.has(itemRoom(item))) {
        await socket.leave(itemRoom(item));
        tellCount(item);
      }
      return { ok: true };
    },

    "bid:place": async (socket, message) => {
      const { guest } = socket.data;
      if (!limits.bids.allows(guest)) return { ok: false, reason: "slow-down" };
      const result = await placeBid(sql, guest, message);
      if ("refused" in result) return { ok: false, reason: result.refused };
      if ("accepted" in result) {
        const { outbid, ...news } = result.accepted;
        io.to(itemRoom(news.item)).emit("bid:accepted", { lot: message.lot, ...news });
        if (outbid) io.to(guestRoom(outbid)).emit("you:outbid", { lot: message.lot, item: news.item, cents: message.cents });
      }
      return { ok: true };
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
    socket.data.guest = guest;
    socket.join(guestRoom(guest));
    if (io.sockets.adapter.rooms.get(guestRoom(guest))!.size > SOCKETS_PER_GUEST) return socket.disconnect(true);

    socket.onAny((event: unknown, ...args: unknown[]) => {
      const [message, reply] = args;
      // Our own pages never flood, invent messages or skip the reply, so whoever does is cut off.
      if (!limits.messages.allows(guest) || !isEvent(event) || args.length !== 2 || typeof reply !== "function") return socket.disconnect(true);
      act(event, socket, message).then((answer) => reply(answer));
    });

    socket.on("disconnecting", () => {
      const items = [...socket.rooms].filter((room) => room.startsWith("item:")).map((room) => room.slice(5));
      setImmediate(() => items.forEach(tellCount));
    });
  });

  async function everySecond() {
    for (const closed of await closeDue(sql)) io.to(itemRoom(closed.item)).emit("lot:closed", closed);
    for (const item of await openDue(sql)) io.to(itemRoom(item)).emit("lot:opened", (await readLot(sql, item))!);
  }

  async function everyMinute() {
    Object.values(limits).forEach((limit) => limit.prune());
    await deleteExpired(sql);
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
