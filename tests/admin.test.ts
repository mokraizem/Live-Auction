import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { bid, gone, next, openSaleroom } from "./saleroom.ts";

let room: Awaited<ReturnType<typeof openSaleroom>>;
beforeAll(async () => {
  room = await openSaleroom("test_admin");
  await vi.waitFor(async () => expect(await room.sql`select from lots`).toHaveLength(14));
}, 30_000);
afterAll(() => room.close());

const chair = { slug: null, title: "Folding chair", kind: "other", made: "Beech", condition: "One slat replaced", startCents: 5000, stepCents: 500, runSeconds: 600, again: false } as const;
const png = Buffer.concat([Buffer.from("\x89PNG\r\n\x1a\n", "latin1"), Buffer.alloc(100)]);

test("nobody but an admin gets anything from an admin message, whatever they send", async () => {
  const people = [await room.guest(1), await room.member("customer")];
  const id = randomUUID();
  for (const client of people) {
    const replies = await Promise.all([
      client.emitWithAck("admin:overview", {}),
      client.emitWithAck("admin:items", {}),
      client.emitWithAck("admin:save", chair),
      client.emitWithAck("admin:sale", { slug: "car", on: false }),
      client.emitWithAck("admin:delete", { slug: "car" }),
      client.emitWithAck("admin:people", { search: "" }),
      client.emitWithAck("admin:person", { id }),
      client.emitWithAck("admin:block", { id, on: true }),
      client.emitWithAck("admin:chats", {}),
      client.emitWithAck("admin:chat", { item: "car" }),
      client.emitWithAck("admin:remove", { id }),
      client.emitWithAck("admin:clear", { item: "car" }),
    ]);
    expect(replies).toEqual(replies.map(() => ({ ok: false, reason: "not-allowed" })));
  }
  const [, customer] = people as [unknown, Awaited<ReturnType<typeof room.member>>];
  expect((await room.account("picture/car", png, customer.cookie)).status).toBe(403);
  expect(await room.sql`select from items`).toHaveLength(14);
});

test("the role is looked up every time, so taking it away works at once", async () => {
  const admin = await room.admin("former");
  expect(await admin.emitWithAck("admin:items", {})).toMatchObject({ ok: true });
  await room.sql`update guests set role = 'customer' where id = ${admin.person}`;
  expect(await admin.emitWithAck("admin:items", {})).toEqual({ ok: false, reason: "not-allowed" });
});

test("a new item goes on sale once it has a picture, sells once, and leaves the board", async () => {
  const admin = await room.admin("seller");
  const watcher = await room.guest(10);
  await watcher.emitWithAck("board:join", {});
  const saved = await admin.emitWithAck("admin:save", chair);
  if (!saved.ok) throw new Error(saved.reason);
  const { slug } = saved;
  expect(await admin.emitWithAck("admin:sale", { slug, on: true })).toEqual({ ok: false, reason: "no-picture" });
  expect((await room.account(`picture/${slug}`, png, admin.cookie)).status).toBe(200);
  const listed = new Promise((resolve) => watcher.on("board:lot", (lot) => lot.item === slug && resolve(lot)));
  expect(await admin.emitWithAck("admin:sale", { slug, on: true })).toEqual({ ok: true });
  expect(await listed).toMatchObject({ title: "Folding chair", open: true, nextCents: 5000 });

  const buyer = await room.member("buyer");
  await bid(buyer, (await room.lot(slug)).id, 5000);
  await room.sql`update lots set ends_at = clock_timestamp() where item = ${slug}`;
  await vi.waitFor(async () => expect((await room.lot(slug)).settled_at).not.toBeNull(), 3000);
  const gone = next(watcher, "board:all");
  await room.sql`update items set on_sale_at = now() - interval '1 hour' where slug = ${slug}`;
  await room.sql`update lots set settled_at = now() - interval '1 minute' where item = ${slug}`;
  expect((await gone).map((lot) => lot.item)).not.toContain(slug);
  expect(await buyer.emitWithAck("me:items", {})).toMatchObject({ items: [{ title: "Folding chair" }] });
});

test("taking an item off sale stops its sale without a winner", async () => {
  const admin = await room.admin("stopper");
  const guest = await room.guest(20);
  await guest.emitWithAck("lot:join", { item: "car" });
  const lot = await room.lot("car");
  await bid(guest, lot.id, 6000);
  await admin.emitWithAck("admin:sale", { slug: "car", on: false });
  expect(await room.lot("car")).toMatchObject({ open: false, leader: null, price_cents: null });
  expect(await bid(guest, lot.id, 7000)).toMatchObject({ ok: false });
  await admin.emitWithAck("admin:sale", { slug: "car", on: true });
  await room.sql`update lots set settled_at = now() - interval '1 minute' where id = ${lot.id}`;
  await vi.waitFor(async () => expect((await room.lot("car")).open).toBe(true), 3000);
});

test("an admin cannot bid, and gets nothing they bid on before they were one", async () => {
  const boss = await room.member("boss");
  const other = await room.member("other");
  const lot = await room.lot("glass-lamp");
  const least = lot.start_cents;
  expect(await bid(other, lot.id, least)).toEqual({ ok: true });
  expect(await bid(boss, lot.id, least + lot.step_cents)).toEqual({ ok: true });
  await room.sql`update guests set role = 'admin' where id = ${boss.person}`;
  expect(await bid(boss, lot.id, least + 5 * lot.step_cents)).toEqual({ ok: false, reason: "not-allowed" });
  await room.sql`update lots set ends_at = clock_timestamp() where id = ${lot.id}`;
  await vi.waitFor(async () => expect((await room.sql`select leader, price_cents from lots where id = ${lot.id} and settled_at is not null`)[0]).toEqual({ leader: other.person, price_cents: least }), 3000);
});

test("a deleted lot ends without a winner and leaves the site, and what was won before stays", async () => {
  const admin = await room.admin("cleaner");
  const winner = await room.member("winner");
  const first = await room.lot("helmet");
  await bid(winner, first.id, first.start_cents);
  await room.sql`update lots set ends_at = clock_timestamp() where id = ${first.id}`;
  await vi.waitFor(async () => expect((await room.lot("helmet")).settled_at).not.toBeNull(), 3000);
  expect(await admin.emitWithAck("admin:delete", { slug: "helmet" })).toEqual({ ok: true });
  expect(await winner.emitWithAck("me:items", {})).toMatchObject({ items: [{ item: "helmet", deleted: true }] });
  expect(await winner.emitWithAck("lot:join", { item: "helmet" })).toEqual({ ok: false, reason: "not-found" });
  const items = await admin.emitWithAck("admin:items", {});
  expect(JSON.stringify(items)).not.toContain("helmet");
  expect(await admin.emitWithAck("admin:sale", { slug: "helmet", on: true })).toEqual({ ok: false, reason: "not-found" });
});

test("an admin sees people with what they own and bid, and never a password or a secret", async () => {
  const admin = await room.admin("reader");
  const member = await room.member("shopper");
  await bid(member, (await room.lot("camera")).id, 98000);
  const found = await admin.emitWithAck("admin:people", { search: "SHOPPER@" });
  expect(found).toMatchObject({ ok: true, people: [{ name: "shopper", email: "shopper@example.com", online: true, bids: 1 }] });
  expect(await admin.emitWithAck("admin:people", { search: "%" })).toMatchObject({ people: [] }); // a sign, not a wildcard
  const detail = await admin.emitWithAck("admin:person", { id: member.person });
  expect(detail).toMatchObject({ bids: [{ item: "camera", cents: 98000 }] });
  const all = JSON.stringify(await admin.emitWithAck("admin:people", { search: "" }));
  for (const word of ["password", "secret", "hash"]) expect(all).not.toContain(word);
});

test("blocking cuts someone off at once and for good, and an admin cannot be blocked", async () => {
  const admin = await room.admin("guard");
  const member = await room.member("rude");
  const end = gone(member);
  expect(await admin.emitWithAck("admin:block", { id: member.person, on: true })).toEqual({ ok: true });
  await end;
  await expect(room.socket({ cookie: member.cookie })).rejects.toThrow();
  expect((await room.session({ cookie: member.cookie })).status).toBe(403);
  expect((await room.account("signin", { email: "rude@example.com", password: "correct horse" })).status).toBe(403);
  expect(await admin.emitWithAck("admin:block", { id: admin.person, on: true })).toEqual({ ok: false, reason: "not-allowed" });
  await admin.emitWithAck("admin:block", { id: member.person, on: false });
  await room.socket({ cookie: member.cookie });
});

test("a removed message, and then a whole removed chat, disappears from every screen", async () => {
  const admin = await room.admin("editor");
  const guest = await room.guest(30);
  await guest.emitWithAck("chat:join", { item: "radio" });
  const id = randomUUID();
  await guest.emitWithAck("chat:send", { id, item: "radio", text: "bad words", reply: null });
  await guest.emitWithAck("chat:send", { id: randomUUID(), item: "radio", text: "an answer", reply: id });
  expect(await admin.emitWithAck("admin:chats", {})).toMatchObject({ chats: [{ item: "radio", title: "Radio and disc player", count: 2, last: { name: "Guest 30", text: "an answer" } }] });
  expect(await admin.emitWithAck("admin:chat", { item: "radio" })).toMatchObject({ messages: [{ text: "an answer", reply: { text: "bad words" } }, { id, text: "bad words", admin: false, blocked: false }] });
  const removed = next(guest, "chat:removed");
  expect(await admin.emitWithAck("admin:remove", { id })).toEqual({ ok: true });
  expect(await removed).toEqual({ item: "radio", id });
  expect(await admin.emitWithAck("admin:chat", { item: "radio" })).toMatchObject({ messages: [{ text: "an answer" }] });
  const cleared = next(guest, "chat:cleared");
  expect(await admin.emitWithAck("admin:clear", { item: "radio" })).toEqual({ ok: true });
  expect(await cleared).toEqual({ item: "radio" });
  expect(await admin.emitWithAck("admin:chats", {})).toEqual({ ok: true, chats: [] });
  expect(await guest.emitWithAck("chat:join", { item: "radio" })).toEqual({ ok: true, messages: [] });
});

test("the overview counts people and sales", async () => {
  const admin = await room.admin("counter");
  const reply = await admin.emitWithAck("admin:overview", {});
  if (!reply.ok) throw new Error(reply.reason);
  expect(reply.overview.hours).toHaveLength(24);
  const [sold] = await room.sql`select sum(price_cents)::int as cents from lots where settled_at is not null and price_cents is not null`;
  expect(sold!.cents).toBeGreaterThanOrEqual(5000);
  expect(reply.overview.hours.reduce((sum, h) => sum + h.cents, 0)).toBe(sold!.cents);
  expect(reply.overview.online).toBeGreaterThan(1);
});
