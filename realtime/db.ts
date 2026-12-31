import { readdir, readFile } from "node:fs/promises";
import postgres, { type Sql } from "postgres";

export const connect = (url: string) => postgres(url, { onnotice: () => {} });

const folder = new URL("../db/", import.meta.url);

/** Where the database is. A direct connection, and online one that checks the server's certificate: "require" alone encrypts, but would trust anybody. */
export const databaseUrl = () => (process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL!).replace("sslmode=require", "sslmode=verify-full&sslrootcert=system");

/** Runs the .sql files in db/ that have not run yet, in order. */
export async function migrate(sql: Sql) {
  const files = (await readdir(folder)).filter((f) => f.endsWith(".sql")).sort();
  await sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(1)`; // two servers starting together take turns
    await tx`create table if not exists migrations (file text primary key)`;
    const done = new Set((await tx`select file from migrations`).map((row) => row.file));
    for (const file of files.filter((f) => !done.has(f))) {
      await tx.unsafe(await readFile(new URL(file, folder), "utf8"));
      await tx`insert into migrations values (${file})`;
    }
  });
}
