import { io } from "socket.io-client";
import { afterAll, beforeAll, expect, test } from "vitest";
import { connect } from "../realtime/db.ts";
import { startServer } from "../realtime/server.ts";
import { bid, gone, next, openSaleroom, type Client } from "./saleroom.ts";

// Hosting may run the socket server more than once. Two of them, on one database, have to feel like one room.
let room: Awaited<ReturnType<typeof openSaleroom>>;
let sql: ReturnType<typeof connect>;
let other: Awaited<ReturnType<typeof startServer>>;

beforeAll(async () => {
  room = await openSaleroom("test_servers");
  sql = connect(process.env.DATABASE_URL!.replace(/[^/]+$/, "test_servers"));
  other = await startServer(sql, 0);
});

afterAll(async () => {
  await other.stop();
  await sql.end();
  await room.close();
});

/** Someone whose socket is on the other server. */
async function there(cookie: string) {
  const origin = `http://localhost:${other.port}`;
  const client: Client = io(origin, { transports: ["websocket"], forceNew: true, reconnection: false, extraHeaders: { origin, cookie } });
  await new Promise<void>((resolve, reject) => client.on("connect", resolve).on("connect_error", reject));
  return client;
}

test("a bid, the people and a long message cross from one server to the other", async () => {
  const ann = await room.guest(11);
  const ben = await there(await room.cookie());
  await ben.emitWithAck("guest:join", { name: "Ben", paddle: 12 });
  await ann.emitWithAck("lot:join", { item: "lantern" });
  await ann.emitWithAck("board:join", {});

  const people = next(ann, "room:people");
  await ben.emitWithAck("lot:join", { item: "lantern" });
  expect(await people).toMatchObject({ count: 2 });

  const { id, start_cents } = await room.lot("lantern");
  const heard = next(ann, "bid:accepted");
  expect(await bid(ben, id, start_cents)).toEqual({ ok: true });
  expect(await heard).toMatchObject({ lot: id, bid: { paddle: 12 } });

  const outbid = next(ben, "you:outbid");
  await bid(ann, id, start_cents + 10_000);
  expect(await outbid).toMatchObject({ item: "lantern" });

  // The whole board is longer than one NOTIFY may be once the titles are long.
  await room.sql`update items set condition = repeat('worn ', 400)`;
  const admin = await there((await room.admin("ada")).cookie);
  const board = next(ann, "board:all");
  await admin.emitWithAck("admin:sale", { slug: "car", on: false });
  expect((await board).some((lot) => lot.item === "car")).toBe(false);
});

test("a lot closes once, whichever server gets to it", async () => {
  const cat = await room.member("cat");
  await cat.emitWithAck("lot:join", { item: "helmet" });
  const { id, start_cents } = await room.lot("helmet");
  await bid(cat, id, start_cents);
  let closed = 0;
  cat.on("lot:closed", () => closed++);
  await room.sql`update lots set ends_at = clock_timestamp() where id = ${id}`;
  await next(cat, "lot:closed");
  await new Promise((r) => setTimeout(r, 2500));
  expect(closed).toBe(1);
});

test("ending a session on one server cuts its sockets on the other", async () => {
  const cookie = await room.cookie();
  const dan = await there(cookie);
  await room.session({ cookie }, "DELETE");
  await gone(dan);
});

test("after a night without visitors, the first one finds the lots open", async () => {
  await other.stop();
  const wake = await room.restart();
  await sql`update lots set ends_at = now() - interval '9 hours' where open`;
  await sql`update beat set at = now() - interval '9 hours'`;
  await wake();
  other = await startServer(sql, 0);
  const [{ open }] = (await sql`select count(*)::int as open from lots where open`) as unknown as [{ open: number }];
  expect(open).toBe(11); // of fourteen: the car is off sale, the helmet was only just sold, and the guest who won the lantern still has their five minutes
});
