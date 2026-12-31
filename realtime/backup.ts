// Vercel runs this once a day (vercel.json). It saves the whole database as one file in a private store and keeps the newest ones.
import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { promisify } from "node:util";
import { del, list, put } from "@vercel/blob";
import { databaseUrl } from "./db.ts";

const KEPT = 14;
const FOLDER = "database/";

/** Without who is signed in, open password links and counters: they are worthless later, and safer not copied. */
export async function dump(url: string, file: string) {
  const address = new URL(url);
  const PGPASSWORD = decodeURIComponent(address.password);
  address.password = ""; // a failed command is logged with its arguments
  await promisify(execFile)("pg_dump", ["--format=custom", "--schema=public", "--no-owner", "--no-acl", "--exclude-table-data=sessions", "--exclude-table-data=password_links", "--exclude-table-data=tries", "--exclude-table-data=relay", `--file=${file}`, `--dbname=${address}`], { env: { ...process.env, PGPASSWORD } });
}

if (import.meta.main) {
  const file = "/tmp/auction.dump";
  await dump(databaseUrl(), file);
  const name = `${FOLDER}${(process.env.VERCEL_SCHEDULE_SCHEDULED_AT ?? new Date().toISOString()).slice(0, 16).replace(":", "-")}.dump`;
  await put(name, await readFile(file), { access: "private", allowOverwrite: true });
  // Only after a good one is safe do the old ones go.
  const { blobs } = await list({ prefix: FOLDER });
  const old = blobs.map((blob) => blob.pathname).sort().reverse().slice(KEPT);
  if (old.length) await del(old);
  console.log(`saved ${name}, deleted ${old.length} old`);
}
