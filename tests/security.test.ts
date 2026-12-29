import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { bid, gone, next, openSaleroom } from "./saleroom.ts";

let room: Awaited<ReturnType<typeof openSaleroom>>;
beforeAll(async () => {
  room = await openSaleroom("test_security");
  await vi.waitFor(async () => expect(await room.sql`select from lots`).toHaveLength(14));
}, 30_000);
afterAll(() => room.close());

const raw = (client: object, ...args: unknown[]) => (client as { emit: (...a: unknown[]) => void }).emit(...args);
const ask = (client: object, event: string, message: unknown) => (client as { timeout: (ms: number) => { emitWithAck: (...a: unknown[]) => Promise<unknown> } }).timeout(3000).emitWithAck(event, message);

test("rule 1: the session cookie is hidden from scripts and other sites, and the database holds only a hash", async () => {
  const cookie = (await room.session()).headers.get("set-cookie")!;
  expect(cookie).toMatch(/; HttpOnly; SameSite=Strict/);
  const secret = cookie.match(/^session=([\w-]{43});/)![1]!;
  const rows = await room.sql`select encode(secret_hash, 'escape') || encode(secret_hash, 'base64') as kept from sessions`;
  expect(rows.some((r) => r.kept.includes(secret))).toBe(false);
});

test("rule 2: no session, a made-up session or an expired session opens no socket", async () => {
  await expect(room.socket({})).rejects.toThrow();
  await expect(room.socket({ cookie: `session=${"a".repeat(43)}` })).rejects.toThrow();
  await expect(room.socket({ cookie: "session=' or 1=1 --" })).rejects.toThrow();
  const cookie = await room.cookie();
  await (await room.socket({ cookie })).disconnect();
  await room.sql`update guests set expires_at = now()`;
  await expect(room.socket({ cookie })).rejects.toThrow();
});

test("rule 2: a guest id slipped into a bid is refused, so nobody can bid as someone else", async () => {
  const [me, other] = [await room.guest(1), await room.guest(2)];
  const lot = await room.lot("car");
  const [victim] = await room.sql`select id from guests where paddle = 2`;
  expect(await ask(me, "bid:place", { id: randomUUID(), lot: lot.id, cents: 6000, guest: victim!.id })).toEqual({ ok: false, reason: "invalid" });
  expect(await bid(me, lot.id, 6000)).toEqual({ ok: true });
  expect(await room.sql`select paddle from bids where lot = ${lot.id}`).toEqual([{ paddle: 1 }]);
  other.disconnect();
});

test("rule 3: a browser cannot name a channel itself, not even another guest's", async () => {
  const spy = await room.guest(11);
  const [victim] = await room.sql`select id from guests where paddle = 1`;
  for (const item of [`guest:${victim!.id}`, `item:car`, "../car", "", 7, null, { $ne: "" }]) {
    expect(await ask(spy, "lot:join", { item })).toEqual({ ok: false, reason: "invalid" });
  }
  expect(await ask(spy, "lot:join", { item: "nothing-here" })).toEqual({ ok: false, reason: "not-found" });
});

test("rule 3: without joining a lot's channel you hear nothing from it, and leaving ends it", async () => {
  const [bidder, inside, outside] = [await room.guest(21), await room.guest(22), await room.guest(23)];
  const lot = await room.lot("radio");
  const heard = vi.fn();
  outside.onAny(heard);
  await inside.emitWithAck("lot:join", { item: "radio" });
  const first = next(inside, "bid:accepted");
  await bid(bidder, lot.id, 4800);
  await first;
  await inside.emitWithAck("lot:leave", { item: "radio" });
  inside.onAny(heard);
  await bid(outside, lot.id, 5000);
  await inside.emitWithAck("clock:read", {});
  expect(heard).not.toHaveBeenCalled();
});

test("rule 4: watching needs a session, bidding also needs a paddle", async () => {
  const client = await room.socket({ cookie: await room.cookie() });
  const lot = await room.lot("camera");
  expect(await client.emitWithAck("lot:join", { item: "camera" })).toMatchObject({ ok: true });
  expect(await bid(client, lot.id, 98000)).toEqual({ ok: false, reason: "no-paddle" });
});

test("rule 4: a session that expires on an open socket can no longer watch or bid, and is cut off", async () => {
  const client = await room.guest(31);
  const lot = await room.lot("camera");
  await room.sql`update guests set expires_at = now() where paddle = 31`;
  expect(await bid(client, lot.id, 98000)).toEqual({ ok: false, reason: "signed-out" });
  expect(await client.emitWithAck("lot:join", { item: "camera" })).toEqual({ ok: false, reason: "signed-out" });
  const end = gone(client);
  await room.everyMinute();
  await end;
});

test("rule 4: a paddle belongs to one guest and is chosen once", async () => {
  const me = await room.guest(41);
  const other = await room.socket({ cookie: await room.cookie() });
  expect(await other.emitWithAck("guest:join", { name: "Copycat", paddle: 41 })).toEqual({ ok: false, reason: "paddle-taken" });
  expect(await me.emitWithAck("guest:join", { name: "Someone else", paddle: 42 })).toEqual({ ok: false, reason: "has-paddle" });
});

test("rule 6: other sites, and callers with no origin, get neither a session nor a socket", async () => {
  const cookie = await room.cookie();
  const port = new URL(room.origin).port;
  for (const origin of ["https://evil.example", "null", "", `http://localhost.evil.example:${port}`, `http://localhost:${Number(port) + 1}`]) {
    await expect(room.socket({ cookie, origin })).rejects.toThrow();
    expect((await room.session({ origin, cookie })).status).toBe(403);
    expect((await room.session({ origin, cookie }, "DELETE")).status).toBe(403);
  }
});

test("rule 7: wrong shapes are refused", async () => {
  const client = await room.guest(51);
  const { id: lot } = await room.lot("helmet");
  const id = randomUUID();
  for (const message of [null, [], "x", {}, { id, lot, cents: "31000" }, { id, lot, cents: 31000.5 }, { id, lot, cents: -1 }, { id, lot, cents: 1e12 }, { id: "x", lot, cents: 31000 }, { id, lot: NaN, cents: 31000 }]) {
    client.disconnect().connect(); // a fresh socket, so the message limit is not what refuses it
    await next(client as never, "connect" as never);
    expect(await ask(client, "bid:place", message)).toMatchObject({ ok: false });
  }
  expect((await room.lot("helmet")).price_cents).toBeNull();
  const fresh = await room.socket({ cookie: await room.cookie() });
  for (const name of ["", " ", "<b>x</b>", "a\u202Eb", "x".repeat(21), "a\nb"]) {
    expect(await ask(fresh, "guest:join", { name, paddle: 52 })).toEqual({ ok: false, reason: "invalid" });
  }
});

test("rule 7: unknown messages, missing replies and messages over 4 KB end the connection", async () => {
  const cookie = await room.cookie();
  const attempts: ((client: object) => void)[] = [
    (c) => raw(c, "lot:delete", {}, () => {}),
    (c) => raw(c, "constructor", {}, () => {}),
    (c) => raw(c, "clock:read", {}),
    (c) => raw(c, "clock:read", {}, {}, () => {}),
    (c) => raw(c, "clock:read", { x: "x".repeat(5000) }, () => {}),
  ];
  for (const attempt of attempts) {
    const client = await room.socket({ cookie });
    const end = gone(client);
    attempt(client);
    await end;
  }
});

test("rule 8: more than 5 bids at once are slowed down, across all of a guest's sockets", async () => {
  const one = await room.guest(61);
  const two = await room.socket({ cookie: one.cookie });
  const { id } = await room.lot("lantern");
  const replies = await Promise.all(Array.from({ length: 12 }, (_, i) => bid(i % 2 ? one : two, id, 1)));
  expect(replies.filter((r) => !r.ok && r.reason === "slow-down").length).toBeGreaterThanOrEqual(6);
});

test("rule 8: a flood of messages ends the connection", async () => {
  const client = await room.guest(62);
  const end = gone(client);
  for (let i = 0; i < 200; i++) raw(client, "clock:read", {}, () => {});
  await end;
});

test("rule 8: a guest gets 5 sockets, not 6", async () => {
  const cookie = await room.cookie();
  const five = await Promise.all(Array.from({ length: 5 }, () => room.socket({ cookie })));
  const sixth = await room.socket({ cookie });
  await gone(sixth);
  expect(five.every((c) => c.connected)).toBe(true);
});

test("rule 8: one address cannot open sessions or sockets without end", async () => {
  const from = { "x-forwarded-for": "1.1.1.1, 203.0.113.9" };
  const sessions = await Promise.all(Array.from({ length: 30 }, () => room.session(from)));
  expect(sessions.filter((r) => r.status === 429).length).toBeGreaterThanOrEqual(8);
  const cookie = await room.cookie();
  const sockets = await Promise.allSettled(Array.from({ length: 40 }, () => room.socket({ cookie, ...from })));
  expect(sockets.filter((r) => r.status === "rejected").length).toBeGreaterThanOrEqual(8);
});

test("rule 9: ending a session closes all its sockets at once and its cookie stops working", async () => {
  const one = await room.guest(71);
  const two = await room.socket({ cookie: one.cookie });
  const bystander = await room.guest(72);
  const ends = Promise.all([gone(one), gone(two)]);
  expect((await room.session({ cookie: one.cookie }, "DELETE")).status).toBe(204);
  await ends;
  expect(bystander.connected).toBe(true);
  await expect(room.socket({ cookie: one.cookie })).rejects.toThrow();
});

test("rule 7: the board and the list of taken paddles accept no extras", async () => {
  const client = await room.socket({ cookie: await room.cookie() });
  for (const event of ["board:join", "paddle:taken"]) {
    expect(await ask(client, event, { all: true })).toEqual({ ok: false, reason: "invalid" });
  }
});

test("nothing the room receives contains a guest id or a secret", async () => {
  const client = await room.guest(81);
  const other = await room.guest(82);
  const heard: unknown[] = [];
  client.onAny((...news) => heard.push(news));
  heard.push(await client.emitWithAck("board:join", {}), await client.emitWithAck("paddle:taken", {}), await client.emitWithAck("lot:join", { item: "car" }));
  await other.emitWithAck("lot:join", { item: "car" });
  const lot = await room.lot("car");
  await bid(other, lot.id, (lot.price_cents ?? lot.start_cents) + lot.step_cents);
  await vi.waitFor(() => {
    for (const event of ["room:people", "bid:accepted", "board:lot"]) expect(JSON.stringify(heard)).toContain(event);
  });
  const ids = await room.sql`select id::text from guests`;
  expect(ids.filter(({ id }) => JSON.stringify(heard).includes(id))).toEqual([]);
});

test("the room counts a guest with two windows once, and notices who leaves", async () => {
  const watcher = await room.guest(91);
  const one = await room.guest(92);
  const two = await room.socket({ cookie: one.cookie });
  let people: { count: number; bidders: { paddle: number }[] } | undefined;
  watcher.on("room:people", (now) => (people = now));
  for (const client of [watcher, one, two]) await client.emitWithAck("lot:join", { item: "glass-lamp" });
  await vi.waitFor(() => expect(people?.bidders.map((b) => b.paddle)).toEqual([91, 92]));
  expect(people!.count).toBe(2);
  one.disconnect();
  two.disconnect();
  await vi.waitFor(() => expect(people!.count).toBe(1));
});

test("another database role that may read every table still sees no row", async () => {
  const tables = await room.sql`select tablename from pg_tables where schemaname = current_schema()`;
  const seen = await room.sql.begin(async (tx) => {
    await tx`set local role pg_read_all_data`;
    const counts = await Promise.all(tables.map(async ({ tablename }) => [tablename, (await tx`select count(*)::int as n from ${tx(tablename)}`)[0]!.n]));
    return Object.fromEntries(counts);
  });
  expect(seen).toEqual(Object.fromEntries(tables.map(({ tablename }) => [tablename, 0])));
  expect(tables.length).toBeGreaterThan(9);
});
