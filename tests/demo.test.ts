import { afterAll, beforeAll, expect, test, vi } from "vitest";
import type { LotSummary } from "../lib/messages.ts";
import { demoBid, demosAt, limitOf, seatDemos, type Demo } from "../realtime/demo.ts";
import { openSaleroom } from "./saleroom.ts";

let room: Awaited<ReturnType<typeof openSaleroom>>;
beforeAll(async () => {
  room = await openSaleroom("test_demo", { demo: true });
}, 30_000);
afterAll(() => room.close());

const demos: Demo[] = [1, 2, 3].map((n) => ({ guest: `${n}`, name: `D${n} (demo)`, paddle: n }));
const lot = (more: Partial<LotSummary> = {}): LotSummary => ({
  lot: 7, item: "car", title: "", kind: "toy", made: "", condition: "", picture: "", open: true, endsAt: 0, startCents: 10_000, cents: 10_000, nextCents: 10_000, leader: null, claimUntil: null, bids: 0, version: 1, ...more,
});
const eager = () => 0;

test("they stop at a limit of their own, never outbid themselves and leave closed lots alone", () => {
  for (const d of demos) expect(limitOf(lot(), d) / 10_000).toBeGreaterThanOrEqual(1.15);
  expect(demoBid(lot(), demos, 1, eager)).toEqual({ guest: "1", lot: 7, cents: 10_000 });
  expect(demoBid(lot({ leader: 1 }), demos, 1, eager)?.guest).toBe("2");
  expect(demoBid(lot({ nextCents: 16_001 }), demos, 1, eager)).toBeUndefined();
  expect(demoBid(lot({ open: false }), demos, 1, eager)).toBeUndefined();
});

test("they answer a person faster than each other, and hold back in a full room", () => {
  const tenth = () => 0.1;
  expect(demoBid(lot({ leader: 500 }), demos, 1, tenth)).toBeDefined();
  expect(demoBid(lot({ leader: 1 }), demos, 1, tenth)).toBeUndefined();
  expect(demoBid(lot({ leader: 500 }), demos, 3, tenth)).toBeUndefined();
});

test("a restart keeps the same five, and nobody can take their look", async () => {
  const before = await seatDemos(room.sql);
  expect(before).toHaveLength(5);
  expect(await seatDemos(room.sql)).toEqual(before);
  const client = await room.socket({ cookie: await room.cookie() });
  expect(await client.emitWithAck("guest:join", { name: "Ada (demo)", paddle: before[0]!.paddle })).toEqual({ ok: false, reason: "invalid" });
});

test("the room sees them labelled and apart from the people, and hears their bids", async () => {
  await vi.waitFor(async () => expect(await room.sql`select from lots`).toHaveLength(14));
  const all = await seatDemos(room.sql);
  const guest = [901, 902, 903, 904, 905, 906].find((paddle) => !all.some((d) => d.paddle === paddle))!;
  const client = await room.guest(guest);
  const people = new Promise((resolve) => client.once("room:people", resolve));
  await client.emitWithAck("lot:join", { item: "car" });
  expect(await people).toEqual({ item: "car", count: 1, bidders: [{ name: `Guest ${guest}`, paddle: guest }], demo: demosAt(all, "car").map(({ name, paddle }) => ({ name, paddle })) });
  const { nextCents, lot: id } = await client.emitWithAck("lot:join", { item: "car" }).then((r) => (r.ok ? r.state : Promise.reject(r.reason)));
  const answer = new Promise<{ bid: { name: string } }>((resolve) => client.on("bid:accepted", (news) => news.bid.paddle !== guest && resolve(news)));
  await client.emitWithAck("bid:place", { id: crypto.randomUUID(), lot: id, cents: nextCents });
  expect((await answer).bid.name).toMatch(/\(demo\)$/);
}, 90_000);

test("week-old sales are cleared away, newer ones stay", async () => {
  const car = await room.lot("car");
  await room.sql`insert into lots (item, open, ends_at, settled_at, price_cents) select 'radio', false, at, at, 5000 from (values (now() - interval '8 days'), (now() - interval '6 days')) v (at)`;
  await room.sql`insert into bids (id, lot, name, paddle, cents) select gen_random_uuid(), id, 'x', 5, 5000 from lots where not open and price_cents = 5000`;
  await room.everyMinute();
  expect(await room.sql`select from lots where price_cents = 5000 and not open`).toHaveLength(1);
  expect(await room.lot("car")).toMatchObject({ id: car.id });
});
