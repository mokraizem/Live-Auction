import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { bid, next, openSaleroom, type Client } from "./saleroom.ts";

let room: Awaited<ReturnType<typeof openSaleroom>>;
let guests: Client[];

beforeAll(async () => {
  room = await openSaleroom("test_bidding");
  guests = await Promise.all(Array.from({ length: 50 }, (_, i) => room.guest(i + 1)));
  await vi.waitFor(async () => expect(await room.sql`select from lots`).toHaveLength(14));
}, 30_000);
afterAll(() => room.close());

const endsIn = (lot: number, seconds: number) => room.sql`update lots set ends_at = clock_timestamp() + ${seconds} * interval '1 second' where id = ${lot}`;

test("50 equal bids at the same instant: one wins, 49 are too low", async () => {
  const lot = await room.lot("car");
  const replies = await Promise.all(guests.map((g) => bid(g, lot.id, 6000)));
  expect(replies.filter((r) => r.ok)).toHaveLength(1);
  expect(replies.filter((r) => !r.ok && r.reason === "too-low")).toHaveLength(49);
  expect(await room.sql`select from bids where lot = ${lot.id}`).toHaveLength(1);
});

test("50 different bids at the same instant: the price only climbs, and the highest bid leads", async () => {
  const lot = await room.lot("radio");
  await Promise.all(guests.map((g, i) => bid(g, lot.id, 4800 + i * 200)));
  const bids = await room.sql`select cents, guest from bids where lot = ${lot.id} order by at`;
  expect(bids.map((b) => b.cents)).toEqual(bids.map((b) => b.cents).toSorted((a, b) => a - b));
  const after = await room.lot("radio");
  expect(after).toMatchObject({ price_cents: 4800 + 49 * 200, leader: bids.at(-1)!.guest, version: 1 + bids.length });
});

test("the same bid sent twice counts once, and its id cannot be reused for another bid", async () => {
  const lot = await room.lot("helmet");
  const id = randomUUID();
  expect(await Promise.all([bid(guests[0]!, lot.id, 31000, id), bid(guests[0]!, lot.id, 31000, id)])).toEqual([{ ok: true }, { ok: true }]);
  expect(await room.sql`select from bids where lot = ${lot.id}`).toHaveLength(1);
  expect(await bid(guests[1]!, lot.id, 32000, id)).toEqual({ ok: false, reason: "invalid" });
});

test("the leader cannot bid against themselves, and a low bid is refused", async () => {
  const lot = await room.lot("lantern");
  expect(await bid(guests[2]!, lot.id, 11999)).toEqual({ ok: false, reason: "too-low" });
  expect(await bid(guests[2]!, lot.id, 12000)).toEqual({ ok: true });
  expect(await bid(guests[2]!, lot.id, 13000)).toEqual({ ok: false, reason: "leading" });
  expect(await bid(guests[3]!, lot.id, 12499)).toEqual({ ok: false, reason: "too-low" });
});

test("everyone in the room hears a bid, and only the person outbid is told so", async () => {
  const [watcher, first, second] = guests.slice(4, 7) as [Client, Client, Client];
  const joined = await watcher.emitWithAck("lot:join", { item: "bronze-lamp" });
  if (!joined.ok) throw new Error(joined.reason);
  const { lot, version } = joined.state;
  const told = vi.fn();
  watcher.on("you:outbid", told);
  second.on("you:outbid", told);

  const heard = next(watcher, "bid:accepted");
  await bid(first, lot, 18000);
  expect(await heard).toMatchObject({ lot, version: version + 1, nextCents: 19000, bid: { paddle: 6, cents: 18000 } });

  const outbid = next(first, "you:outbid");
  await bid(second, lot, 19000);
  expect(await outbid).toEqual({ lot, item: "bronze-lamp", cents: 19000 });
  expect(told).not.toHaveBeenCalled();
});

test("a late bid moves the close to 15 seconds away, and an early one does not move it", async () => {
  const lot = await room.lot("glass-lamp");
  await bid(guests[7]!, lot.id, 24000);
  expect((await room.lot("glass-lamp")).ends_at).toEqual(lot.ends_at);
  await endsIn(lot.id, 4);
  await bid(guests[8]!, lot.id, 25000);
  const left = (await room.lot("glass-lamp")).ends_at.getTime() - Date.now();
  expect(left).toBeGreaterThan(13_000);
  expect(left).toBeLessThan(16_000);
});

test("a bid that waited behind another one past the close is refused", async () => {
  const lot = await room.lot("camera");
  await endsIn(lot.id, 0.6);
  let late: Promise<unknown>;
  await room.sql.begin(async (tx) => {
    await tx`select from lots where id = ${lot.id} for update`;
    late = bid(guests[9]!, lot.id, 98000); // in time, but it has to wait for us
    await tx`select pg_sleep(1.2)`;
  });
  expect(await late!).toEqual({ ok: false, reason: "closed" });
});

test("a lot that ends while the server is down is closed when it is back, and is sold again later", async () => {
  const lot = await room.lot("car");
  const start = await room.restart();
  await endsIn(lot.id, 0.2);
  await new Promise((r) => setTimeout(r, 500));
  expect((await room.lot("car")).open).toBe(true);
  await start();
  await vi.waitFor(async () => expect((await room.lot("car")).open).toBe(false), 3000);
  expect(await room.lot("car")).toMatchObject({ price_cents: 6000, settled_at: null }); // a guest won, and has five minutes

  await room.sql`update lots set claim_until = null, settled_at = clock_timestamp() - interval '30 seconds' where id = ${lot.id}`;
  await vi.waitFor(async () => expect(await room.lot("car")).toMatchObject({ open: true, price_cents: null }), 3000);
  expect((await room.lot("car")).id).not.toBe(lot.id);
}, 10_000);

test("the room hears a lot close, with its winner", async () => {
  const [watcher, winner] = [await room.guest(501), await room.guest(502)];
  const joined = await watcher.emitWithAck("lot:join", { item: "car" });
  if (!joined.ok) throw new Error(joined.reason);
  await bid(winner, joined.state.lot, 6000);
  const closed = next(watcher, "lot:closed");
  await endsIn(joined.state.lot, 0.1);
  expect(await closed).toMatchObject({ item: "car", winner: { name: "Guest 502", paddle: 502, cents: 6000 }, claimUntil: expect.any(Number) });
  expect(await bid(watcher, joined.state.lot, 7000)).toEqual({ ok: false, reason: "closed" });
});
