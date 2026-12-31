import { execFileSync } from "node:child_process";
import { expect, test } from "vitest";
import { dump } from "../realtime/backup.ts";
import { connect } from "../realtime/db.ts";
import { openSaleroom } from "./saleroom.ts";

test("a backup brings everything back, except who was signed in", async () => {
  const room = await openSaleroom("test_backup");
  await room.member("Ann");
  const url = (name: string) => process.env.DATABASE_URL!.replace(/[^/]+$/, name);
  await dump(url("test_backup"), "/tmp/test.dump");
  await room.close();

  const admin = connect(process.env.DATABASE_URL!);
  await admin`drop database if exists test_restored with (force)`;
  await admin`create database test_restored`;
  await admin.end();
  // The same command as in the README.
  execFileSync("pg_restore", ["--clean", "--if-exists", "--no-owner", "--single-transaction", `--dbname=${url("test_restored")}`, "/tmp/test.dump"]);
  const sql = connect(url("test_restored"));
  expect(await sql`select name, password_hash from guests where email = 'ann@example.com'`).toMatchObject([{ name: "Ann", password_hash: expect.stringContaining(":") }]);
  expect(await sql`select from items`).toHaveLength(14);
  expect(await sql`select from sessions`).toHaveLength(0);
  expect((await sql`select from pg_tables where schemaname = 'public' and not rowsecurity`).length).toBe(0);
  await sql.end();
}, 30_000);
