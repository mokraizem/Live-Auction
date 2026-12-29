import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import type { ChatMessage } from "../lib/messages.ts";
import { bid, next, openSaleroom, type Client } from "./saleroom.ts";

let room: Awaited<ReturnType<typeof openSaleroom>>;
beforeAll(async () => {
  room = await openSaleroom("test_chat");
  await vi.waitFor(async () => expect(await room.sql`select from lots`).toHaveLength(14));
}, 30_000);
afterAll(() => room.close());

const say = (client: Client, item: string, text: string, more: { id?: string; reply?: string } = {}) =>
  client.timeout(3000).emitWithAck("chat:send", { id: more.id ?? randomUUID(), item, text, reply: more.reply ?? null });
const enter = (client: Client, item: string) => client.timeout(3000).emitWithAck("chat:join", { item });
const read = async (client: Client, item: string): Promise<ChatMessage[]> => {
  const reply = await enter(client, item);
  if (!reply.ok) throw new Error(reply.reason);
  return reply.messages;
};
async function inside(paddle: number, item: string) {
  const client = await room.guest(paddle);
  await enter(client, item);
  return client;
}

test("a message reaches the room with the sender's own name, and stays for whoever comes later", async () => {
  const [one, two] = [await inside(1, "car"), await inside(2, "car")];
  const heard = next(two, "chat:message");
  expect(await say(one, "car", "  Is the\n paint   original? ")).toEqual({ ok: true });
  expect(await heard).toMatchObject({ item: "car", message: { name: "Guest 1", paddle: 1, text: "Is the paint original?", reply: null, reactions: {} } });
  expect((await read(await room.guest(3), "car")).map((m) => m.text)).toEqual(["Is the paint original?"]);
});

test("only guests in the chat hear it or write in it", async () => {
  const [member, outsider] = [await inside(11, "radio"), await room.guest(12)];
  const heard = vi.fn();
  outsider.on("chat:message", heard);
  outsider.on("chat:reactions", heard);
  await enter(outsider, "camera"); // being in one chat gives nothing in another
  expect(await say(outsider, "radio", "hello")).toEqual({ ok: false, reason: "not-found" });
  const id = randomUUID();
  await say(member, "radio", "just us", { id });
  await member.emitWithAck("chat:react", { id, reaction: "heart", on: true });
  expect(await outsider.emitWithAck("chat:react", { id, reaction: "heart", on: true })).toEqual({ ok: false, reason: "not-found" });
  await member.emitWithAck("chat:leave", { item: "radio" });
  expect(await say(member, "radio", "after leaving")).toEqual({ ok: false, reason: "not-found" });
  expect(heard).not.toHaveBeenCalled();
});

test("reading needs a session, and writing or reacting also needs a paddle", async () => {
  const [writer, watcher] = [await inside(21, "helmet"), await room.socket({ cookie: await room.cookie() })];
  const id = randomUUID();
  await say(writer, "helmet", "hi", { id });
  expect(await read(watcher, "helmet")).toHaveLength(1);
  expect(await say(watcher, "helmet", "no paddle")).toEqual({ ok: false, reason: "no-paddle" });
  expect(await watcher.emitWithAck("chat:react", { id, reaction: "clap", on: true })).toEqual({ ok: false, reason: "no-paddle" });
  await room.sql`update guests set expires_at = now() where paddle = 21`;
  expect(await say(writer, "helmet", "too late")).toEqual({ ok: false, reason: "signed-out" });
  expect(await enter(writer, "helmet")).toEqual({ ok: false, reason: "signed-out" });
});

test("nobody can write as someone else, take over a message or send odd text", async () => {
  const [one, two] = [await inside(31, "lantern"), await inside(32, "lantern")];
  const id = randomUUID();
  const good = { id: randomUUID(), item: "lantern", text: "x", reply: null };
  const bad = [{ ...good, name: "Guest 32" }, { ...good, paddle: 32 }, { ...good, text: "" }, { ...good, text: " \n " }, { ...good, text: "x".repeat(281) }, { ...good, text: "abc\u202Edef" }, { ...good, text: "a\u0000b" }, { ...good, text: `z${"\u0301".repeat(12)}` }, { ...good, item: "chat:car" }];
  for (const message of bad) expect(await one.emitWithAck("chat:send", message as never)).toEqual({ ok: false, reason: "invalid" });
  await say(one, "lantern", "mine", { id });
  expect(await say(two, "lantern", "stolen", { id })).toEqual({ ok: false, reason: "invalid" });
  expect(await say(one, "lantern", "mine", { id })).toEqual({ ok: true }); // a retry
  expect((await read(one, "lantern")).map((m) => m.text)).toEqual(["mine"]);
  expect(await one.emitWithAck("chat:react", { id, reaction: "bomb" as never, on: true })).toEqual({ ok: false, reason: "invalid" });
});

test("text that looks like code is only text", async () => {
  const one = await inside(41, "glass-lamp");
  const text = "<img src=x onerror=alert(1)> '; drop table messages; -- 👩‍🎨 مرحبا";
  await say(one, "glass-lamp", text);
  expect((await read(one, "glass-lamp")).at(-1)!.text).toBe(text);
});

test("answers point to a message in the same chat, and one reaction per guest counts", async () => {
  const [one, two] = [await inside(51, "camera"), await inside(52, "camera")];
  const [first, other] = [randomUUID(), randomUUID()];
  await say(one, "camera", "first", { id: first });
  await say(two, "camera", "second", { reply: first });
  await enter(one, "bronze-lamp");
  await say(one, "bronze-lamp", "elsewhere", { id: other });
  await say(two, "camera", "third", { reply: other });
  for (const on of [true, true]) await two.emitWithAck("chat:react", { id: first, reaction: "fire", on });
  await one.emitWithAck("chat:react", { id: first, reaction: "fire", on: true });
  const messages = await read(one, "camera");
  expect(messages.map((m) => m.reply?.text ?? null)).toEqual([null, "first", null]);
  expect(messages[0]!.reactions).toEqual({ fire: [51, 52] });
  await two.emitWithAck("chat:react", { id: first, reaction: "fire", on: false });
  expect((await read(one, "camera"))[0]!.reactions).toEqual({ fire: [51] });
});

test("more than 5 messages at once are slowed down", async () => {
  const one = await inside(61, "car");
  const replies = await Promise.all(Array.from({ length: 9 }, (_, i) => say(one, "car", `spam ${i}`)));
  expect(replies.filter((r) => !r.ok && r.reason === "slow-down").length).toBeGreaterThanOrEqual(3);
});

test("the chat, the board and the sold list never contain a guest id", async () => {
  const [one, two] = [await inside(71, "radio"), await inside(72, "radio")];
  const heard: unknown[] = [];
  one.onAny((...news) => heard.push(news));
  heard.push(await one.emitWithAck("board:join", {}));
  const id = randomUUID();
  await say(two, "radio", "hello", { id });
  await two.emitWithAck("chat:react", { id, reaction: "wow", on: true });
  const lot = await room.lot("radio");
  await bid(two, lot.id, lot.price_cents ? lot.price_cents + lot.step_cents : lot.start_cents);
  await room.sql`update guests set expires_at = 'infinity' where paddle = 72`; // someone who stays, so the sale is final at once
  await room.sql`update lots set ends_at = now() where id = ${lot.id}`;
  await vi.waitFor(() => {
    for (const event of ["chat:message", "chat:reactions", "board:sold"]) expect(JSON.stringify(heard)).toContain(event);
  }, 4000);
  heard.push(await read(one, "radio"), await one.emitWithAck("board:join", {}));
  const ids = await room.sql`select id::text from guests`;
  expect(ids.filter((g) => JSON.stringify(heard).includes(g.id))).toEqual([]);
});

test("the board says how many are in each room", async () => {
  const [one, two] = [await room.guest(81), await room.guest(82)];
  await one.emitWithAck("board:join", {});
  const news = next(one, "board:people");
  await two.emitWithAck("lot:join", { item: "bronze-lamp" });
  expect(await news).toEqual({ item: "bronze-lamp", count: 1 });
  expect(await one.emitWithAck("board:join", {})).toMatchObject({ people: { "bronze-lamp": 1, lantern: 0 } });
});
