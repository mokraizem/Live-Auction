import { randomUUID } from "node:crypto";
import { io, type Socket } from "socket.io-client";
import type { ClientEvents, Reply, ServerEvents } from "../lib/messages.ts";
import { connect, migrate } from "../realtime/db.ts";
import { startServer } from "../realtime/server.ts";

export type Client = Socket<ServerEvents, ClientEvents>;

/** A fresh database and a running server, for one test file. */
export async function openSaleroom(name: string, options?: { demo?: boolean; port?: number }) {
  const admin = connect(process.env.DATABASE_URL!);
  await admin.unsafe(`drop database if exists ${name} with (force)`);
  await admin.unsafe(`create database ${name}`);
  await admin.end();

  const sql = connect(process.env.DATABASE_URL!.replace(/[^/]+$/, name));
  await migrate(sql);
  let server = await startServer(sql, options?.port ?? 0, options);
  const { port } = server; // kept over a restart
  const origin = `http://localhost:${port}`;
  const clients: Client[] = [];
  let address = 0;
  let members = 600;

  const room = {
    sql,
    origin,
    /** Each call comes from its own address, so tests do not use up each other's limits. */
    session: (headers: Record<string, string> = {}, method = "POST") =>
      fetch(`${origin}/session`, { method, headers: { origin, "x-forwarded-for": `10.0.${address >> 8}.${address++ & 255}`, ...headers } }),

    async cookie() {
      return (await room.session()).headers.get("set-cookie")!.split(";")[0]!;
    },

    /** Resolves once connected, or rejects if the server refuses. */
    async socket(headers: Record<string, string>): Promise<Client> {
      const client: Client = io(origin, {
        transports: ["websocket"],
        forceNew: true,
        reconnection: false,
        extraHeaders: { origin, "x-forwarded-for": `10.1.${address >> 8}.${address++ & 255}`, ...headers },
      });
      clients.push(client);
      await new Promise<void>((resolve, reject) => client.on("connect", resolve).on("connect_error", reject));
      return client;
    },

    /** A connected guest with a paddle. */
    async guest(paddle: number) {
      const cookie = await room.cookie();
      const client = await room.socket({ cookie });
      const joined = await client.emitWithAck("guest:join", { name: `Guest ${paddle}`, paddle });
      if (!joined.ok) throw new Error(joined.reason);
      return Object.assign(client, { cookie });
    },

    /** A call to /account, from an address of its own. */
    account: (path: string, body: object | Buffer, cookie = "", method = Buffer.isBuffer(body) ? "PUT" : "POST", headers: Record<string, string> = {}) =>
      fetch(`${origin}/account/${path}`, {
        method,
        headers: { origin, cookie, "x-forwarded-for": `10.2.${address >> 8}.${address++ & 255}`, ...headers },
        body: Buffer.isBuffer(body) ? new Uint8Array(body) : JSON.stringify(body),
      }),

    /** A new account, signed in. */
    async member(name: string, cookie = "") {
      const res = await room.account("register", { email: `${name}@example.com`, name, password: "correct horse" }, cookie);
      if (res.status !== 201) throw new Error(await res.text());
      // The random number it got may be one a test gives to a guest later, so it gets one that no test uses.
      if (!cookie) await sql`update guests set paddle = ${++members} where email = lower(${`${name}@example.com`})`;
      const client = await room.socket({ cookie: cookieOf(res) });
      const [{ id, paddle }] = (await sql`select id, paddle from guests where email = lower(${`${name}@example.com`})`) as unknown as [{ id: string; paddle: number }];
      return Object.assign(client, { cookie: cookieOf(res), person: id, paddle });
    },

    async admin(name: string) {
      const member = await room.member(name);
      await sql`update guests set role = 'admin' where id = ${member.person}`;
      return member;
    },

    async lot(item: string) {
      const [lot] = await sql`select lots.*, step_cents, start_cents from lots join items on slug = item where item = ${item} order by id desc limit 1`;
      return lot!;
    },

    async restart() {
      await server.stop();
      return async () => {
        server = await startServer(sql, port, options);
      };
    },

    everyMinute: () => server.everyMinute(),

    async close() {
      clients.forEach((c) => c.disconnect());
      await server.stop();
      await sql.end();
    },
  };
  return room;
}

export const cookieOf = (res: Response) => res.headers.get("set-cookie")!.split(";")[0]!;

export const bid = (client: Client, lot: number, cents: number, id: string = randomUUID()): Promise<Reply> =>
  client.timeout(5000).emitWithAck("bid:place", { id, lot, cents });

export const next = <E extends keyof ServerEvents>(client: Client, event: E) =>
  new Promise<Parameters<ServerEvents[E]>[0]>((resolve) => client.once(event, resolve as never));

export const gone = (client: Client) => new Promise<void>((resolve) => (client.connected ? client.once("disconnect", () => resolve()) : resolve()));
