import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import type { ServerEvents } from "../lib/messages.ts";
import { bid, cookieOf, gone, next, openSaleroom, type Client } from "./saleroom.ts";

let room: Awaited<ReturnType<typeof openSaleroom>>;
beforeAll(async () => {
  room = await openSaleroom("test_accounts");
  await vi.waitFor(async () => expect(await room.sql`select from lots`).toHaveLength(14));
}, 30_000);
afterAll(() => room.close());

type News = Parameters<ServerEvents["lot:closed"]>[0];
const end = (item: string) => room.sql`update lots set ends_at = clock_timestamp() where item = ${item} and open`;
const timeOut = (item: string) => room.sql`update lots set claim_until = clock_timestamp() where item = ${item} and claim_until is not null`;
const closing = (client: Client, item: string) =>
  new Promise<News>((resolve) => {
    client.on("lot:closed", function heard(news) {
      if (news.item !== item) return;
      client.off("lot:closed", heard);
      resolve(news);
    });
  });
const reasonOf = async (res: Response) => ((await res.json()) as { reason: string }).reason;

/** The secret in the newest mail to this address, from the mail catcher. */
async function linkSentTo(address: string) {
  const mails = "http://mail:8025/api/v1";
  return vi.waitFor(async () => {
    const { messages } = (await (await fetch(`${mails}/search?query=${encodeURIComponent(`to:${address}`)}`)).json()) as { messages: { ID: string }[] };
    const { Text, HTML } = (await (await fetch(`${mails}/message/${messages[0]!.ID}`)).json()) as { Text: string; HTML: string };
    const secret = Text.match(/http:\/\/localhost:8080\/password#([\w-]{43})\s/)![1]!;
    expect(HTML).toContain(`href="http://localhost:8080/password#${secret}" class="button"`);
    return secret;
  }, 5000);
}

test("a guest who registers keeps their paddle and bids, gets a new cookie, and the old one stops working", async () => {
  const guest = await room.guest(100);
  const lot = await room.lot("camera");
  await bid(guest, lot.id, 98000);
  const member = await room.member("ann", guest.cookie);
  expect(member.paddle).toBe(100);
  expect((await room.lot("camera")).leader).toBe(member.person);
  expect(member.cookie).not.toBe(guest.cookie);
  await expect(room.socket({ cookie: guest.cookie })).rejects.toThrow();
  expect(await (await room.session({ cookie: member.cookie })).json()).toMatchObject({ me: { name: "ann", paddle: 100 }, account: { email: "ann@example.com", admin: false } });
});

test("the password is kept as a hash, and only the right one opens the account", async () => {
  await room.member("ben");
  const [row] = await room.sql`select password_hash from guests where email = 'ben@example.com'`;
  expect(row!.password_hash).not.toContain("correct");
  expect((await room.account("signin", { email: "BEN@example.com ", password: "correct horse" })).status).toBe(200);
  const wrong = await room.account("signin", { email: "ben@example.com", password: "correct horses" });
  const nobody = await room.account("signin", { email: "nobody@example.com", password: "correct horse" });
  expect([wrong.status, await reasonOf(wrong)]).toEqual([nobody.status, await reasonOf(nobody)]); // the same answer for both
  expect(wrong.headers.get("set-cookie")).toBeNull();
  expect(await reasonOf(await room.account("register", { email: "ben@example.com", name: "Ben", password: "another one" }))).toBe("email-taken");
});

test("guessing a password is slowed down per account, from however many addresses", async () => {
  await room.member("cat");
  const guess = (headers = {}) => room.account("signin", { email: "cat@example.com", password: "guess" }, "", "POST", headers);
  const slowed = async (tries: Promise<Response>[]) => (await Promise.all(tries)).filter((r) => r.status === 429).length;
  const from = { "x-forwarded-for": "203.0.113.1" };
  expect(await slowed(Array.from({ length: 14 }, () => guess(from)))).toBe(4);
  expect((await room.account("signin", { email: "cat@example.com", password: "correct horse" })).status).toBe(200); // that did not lock the owner out
  await (await room.restart())();
  expect((await guess(from)).status).toBe(429); // a restart forgets nothing
  expect(await slowed(Array.from({ length: 45 }, () => guess()))).toBeGreaterThanOrEqual(5);
  await room.sql`update tries set until = now()`;
  expect((await guess(from)).status).toBe(401);
  await room.everyMinute();
  expect(await room.sql`select from tries where until <= now()`).toHaveLength(0);
});

test("one address cannot use up the accounts, the paddles or the calls", async () => {
  const from = { "x-forwarded-for": "203.0.113.2" };
  const register = (i: number) => room.account("register", { email: `many${i}@example.com`, name: "Many", password: "correct horse" }, "", "POST", from);
  const made = await Promise.all(Array.from({ length: 12 }, (_, i) => register(i)));
  expect(made.map((r) => r.status).sort()).toEqual([...Array(10).fill(201), 429, 429]);
  const checks = await Promise.all(Array.from({ length: 20 }, () => room.account("check", { secret: "a".repeat(43) }, "", "POST", from)));
  expect(checks.filter((r) => r.status === 429)).toHaveLength(2);
  await room.sql`insert into tries values ('paddle 203.0.113.2', 30, now() + interval '1 day')`;
  const guest = await room.socket({ cookie: await room.cookie(), ...from });
  expect(await guest.emitWithAck("guest:join", { name: "Many", paddle: 990 })).toEqual({ ok: false, reason: "slow-down" });
});

test("other sites cannot register, sign in or upload, and odd messages are refused", async () => {
  const body = { email: "x@example.com", name: "X", password: "correct horse" };
  expect((await room.account("register", body, "", "POST", { origin: "https://evil.example" })).status).toBe(403);
  for (const odd of [{ ...body, role: "admin" }, { ...body, password: "short" }, { ...body, name: "Ada (demo)" }, { ...body, email: "x" }, [], { ...body, name: "x".repeat(5000) }]) {
    expect((await room.account("register", odd)).status).toBe(400);
  }
  expect((await room.account("constructor", body)).status).toBe(404);
});

test("signing in hands over what the guest did: the lead, the bids and the chat", async () => {
  const member = await room.member("dan");
  const guest = await room.guest(110);
  const lot = await room.lot("radio");
  await guest.emitWithAck("lot:join", { item: "radio" });
  await guest.emitWithAck("chat:join", { item: "radio" });
  await bid(guest, lot.id, 4800);
  await guest.emitWithAck("chat:send", { id: randomUUID(), item: "radio", text: "mine", reply: null });
  const res = await room.account("signin", { email: "dan@example.com", password: "correct horse" }, guest.cookie);
  expect(res.status).toBe(200);
  expect((await room.lot("radio")).leader).toBe(member.person);
  const state = await member.emitWithAck("lot:join", { item: "radio" });
  expect(state).toMatchObject({ state: { bids: [{ name: "dan", paddle: member.paddle }] } });
  await member.emitWithAck("chat:join", { item: "radio" }).then((r) => expect(r).toMatchObject({ messages: [{ name: "dan", paddle: member.paddle, text: "mine" }] }));
  expect(await room.sql`select from guests where paddle = 110`).toHaveLength(0);
  expect(await bid(member, lot.id, 5000)).toEqual({ ok: false, reason: "leading" }); // still the same person
});

test("an account that wins has it at once", async () => {
  const member = await room.member("eve");
  const lot = await room.lot("helmet");
  await member.emitWithAck("lot:join", { item: "helmet" });
  await bid(member, lot.id, 31000);
  const closed = closing(member, "helmet");
  await end("helmet");
  expect(await closed).toMatchObject({ winner: { name: "eve", cents: 31000 }, claimUntil: null });
  expect(await member.emitWithAck("me:items", {})).toMatchObject({ ok: true, items: [{ item: "helmet", cents: 31000 }] });
});

test("a guest who wins gets 5 minutes, and signing in within them keeps it", async () => {
  const guest = await room.guest(120);
  const second = await room.guest(121);
  const lot = await room.lot("glass-lamp");
  await guest.emitWithAck("lot:join", { item: "glass-lamp" });
  await bid(second, lot.id, 24000);
  await bid(guest, lot.id, 26000);
  const [closed, claims] = [closing(guest, "glass-lamp"), next(guest, "you:claims")];
  await end("glass-lamp");
  const { claimUntil } = await closed;
  expect(claimUntil! - Date.now()).toBeGreaterThan(290_000);
  expect(claimUntil! - Date.now()).toBeLessThanOrEqual(301_000);
  expect(await claims).toMatchObject([{ item: "glass-lamp", cents: 26000, next: { paddle: 121, cents: 24000 } }]);
  const [{ sold }] = (await room.sql`select count(*)::int as sold from lots where settled_at is not null and item = 'glass-lamp'`) as unknown as [{ sold: number }];
  expect(sold).toBe(0);

  const member = await room.member("fay", guest.cookie);
  expect(await room.lot("glass-lamp")).toMatchObject({ leader: member.person, claim_until: null, settled_at: expect.any(Date) });
  expect(await member.emitWithAck("me:items", {})).toMatchObject({ items: [{ item: "glass-lamp", cents: 26000 }] });
});

test("without signing in it goes down the line, each at their own highest bid, past anyone blocked, until an account has it", async () => {
  const [first, blocked, third] = [await room.guest(130), await room.guest(131), await room.guest(132)];
  const member = await room.member("gil");
  const lot = await room.lot("bronze-lamp");
  await third.emitWithAck("lot:join", { item: "bronze-lamp" });
  await bid(member, lot.id, 18000);
  await bid(third, lot.id, 19000);
  await bid(member, lot.id, 20000);
  await bid(third, lot.id, 21000);
  await bid(blocked, lot.id, 22000);
  await bid(first, lot.id, 25000);
  await room.sql`update guests set blocked = true where paddle = 131`;

  let news = closing(third, "bronze-lamp");
  const won = next(first, "you:claims");
  await end("bronze-lamp");
  await won;
  expect(await news).toMatchObject({ winner: { paddle: 130, cents: 25000 }, claimUntil: expect.any(Number) });
  news = closing(third, "bronze-lamp");
  const lost = next(first, "you:claims");
  await timeOut("bronze-lamp");
  expect(await news).toMatchObject({ winner: { paddle: 132, cents: 21000 }, claimUntil: expect.any(Number) });
  expect(await lost).toEqual([]);
  news = closing(third, "bronze-lamp");
  await timeOut("bronze-lamp");
  expect(await news).toMatchObject({ winner: { name: "gil", cents: 20000 }, claimUntil: null });

  // Too late: signing in now does not bring it back.
  await room.member("hal", first.cookie);
  expect((await room.lot("bronze-lamp")).leader).toBe(member.person);
});

test("if nobody signs in, nobody gets it, and it is sold again", async () => {
  const guest = await room.guest(140);
  const lot = await room.lot("lantern");
  await guest.emitWithAck("lot:join", { item: "lantern" });
  await bid(guest, lot.id, 12000);
  let news = closing(guest, "lantern");
  await end("lantern");
  await news;
  news = closing(guest, "lantern");
  await timeOut("lantern");
  expect(await news).toMatchObject({ winner: null, claimUntil: null });
  await room.sql`update lots set settled_at = now() - interval '1 minute' where id = ${lot.id}`;
  await vi.waitFor(async () => expect(await room.lot("lantern")).toMatchObject({ open: true, price_cents: null }), 3000);
  expect((await room.lot("lantern")).id).not.toBe(lot.id); // the old bids stay with the old sale
});

test("a password changes only through the mailed link, once, and signs every browser out", async () => {
  const member = await room.member("ida");
  expect((await room.account("link", { email: "ida@example.com" }, member.cookie)).status).toBe(200);
  const old = await linkSentTo("ida@example.com");
  await room.account("link", { email: "ida@example.com" }, member.cookie);
  const secret = await vi.waitFor(async () => {
    const newest = await linkSentTo("ida@example.com");
    if (newest === old) throw new Error("not there yet");
    return newest;
  });
  expect((await room.account("check", { secret: old })).status).toBe(410); // only the newest works
  expect((await room.account("check", { secret })).status).toBe(200);
  const [row] = await room.sql`select encode(secret_hash, 'escape') as kept from password_links`;
  expect(row!.kept).not.toContain(secret);

  const end = gone(member);
  const res = await room.account("password", { secret, password: "a new password" });
  expect(res.status).toBe(200);
  await end;
  await expect(room.socket({ cookie: member.cookie })).rejects.toThrow();
  await room.socket({ cookie: cookieOf(res) });
  expect((await room.account("password", { secret, password: "yet another one" })).status).toBe(410);
  expect((await room.account("signin", { email: "ida@example.com", password: "correct horse" })).status).toBe(401);
  expect((await room.account("signin", { email: "ida@example.com", password: "a new password" })).status).toBe(200);
});

test("an old link does nothing, and asking for a stranger tells nothing", async () => {
  await room.member("jon");
  await room.account("link", { email: "jon@example.com" });
  const secret = await linkSentTo("jon@example.com");
  await room.sql`update password_links set expires_at = now()`;
  expect((await room.account("password", { secret, password: "a new password" })).status).toBe(410);
  expect((await room.account("link", { email: "stranger@example.com" })).status).toBe(200);
});

const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(500)]);

test("a photo needs an account, has to be a picture, and is served as nothing else", async () => {
  const guest = await room.guest(150);
  expect((await room.account("photo", jpeg, guest.cookie)).status).toBe(401);
  const member = await room.member("kim");
  expect((await room.account("photo", Buffer.from("<svg onload=alert(1)>"), member.cookie)).status).toBe(415);
  expect((await room.account("photo", Buffer.concat([jpeg, Buffer.alloc(250_000)]), member.cookie)).status).toBe(413);
  expect((await room.account("photo", jpeg, member.cookie)).status).toBe(200);
  const { me } = (await (await room.session({ cookie: member.cookie })).json()) as { me: { photo: string } };
  const res = await fetch(`${room.origin}/pictures/${me.photo}`);
  expect([res.headers.get("content-type"), res.headers.get("x-content-type-options"), res.headers.get("content-security-policy")]).toEqual(["image/jpeg", "nosniff", "default-src 'none'; sandbox"]);
  expect((await fetch(`${room.origin}/pictures/${randomUUID()}`)).status).toBe(404);
  const people = next(member, "room:people");
  await member.emitWithAck("lot:join", { item: "car" });
  expect(await people).toMatchObject({ bidders: [{ name: "kim", photo: me.photo }] });
});

test("signing out ends that browser only", async () => {
  const one = await room.member("lea");
  const two = await room.socket({ cookie: cookieOf(await room.account("signin", { email: "lea@example.com", password: "correct horse" })) });
  const end = gone(one);
  await room.session({ cookie: one.cookie }, "DELETE");
  await end;
  expect(two.connected).toBe(true);
  expect(await room.sql`select from guests where email = 'lea@example.com'`).toHaveLength(1);
});
