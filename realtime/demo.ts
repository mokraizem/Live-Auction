import { createHash, randomBytes } from "node:crypto";
import type { Sql } from "postgres";
import type { Bidder, LotSummary } from "../lib/messages.ts";
import { takenPaddles } from "./guests.ts";

// Visitors cannot type brackets in a name, so nobody else can look like one of these.
const names = ["Ada (demo)", "Leo (demo)", "Mia (demo)", "Sam (demo)", "Noor (demo)"];
const SEATS = 3; // demo bidders at each object
const CROWD = 3; // with this many real people in a room, they hold back

export type Demo = Bidder & { guest: string };

/** The same number from 0 to 1 for the same words, so nothing has to be kept over a restart. */
const chance = (words: string) => createHash("sha256").update(words).digest().readUInt32BE() / 2 ** 32;

/** Guests like any other, except that nobody holds their secret and they never expire. */
export async function seatDemos(sql: Sql): Promise<Demo[]> {
  const taken = new Set(await takenPaddles(sql));
  const free = Array.from({ length: 999 }, (_, i) => i + 1).filter((paddle) => !taken.has(paddle));
  for (const name of names) {
    const [paddle] = free.splice(Math.floor(Math.random() * free.length), 1);
    await sql`
      insert into guests (secret_hash, expires_at, name, paddle)
      select ${randomBytes(32)}, 'infinity', ${name}, ${paddle!} where not exists (select from guests where name = ${name})`;
  }
  return sql<Demo[]>`select id as guest, name, paddle from guests where name = any(${names}) order by name`;
}

/** The ones who sit at this object, always the same. */
export function demosAt(demos: Demo[], item: string) {
  const first = Math.floor(chance(item) * demos.length);
  return demos.map((_, i) => demos[(first + i) % demos.length]!).slice(0, SEATS);
}

/** What this one will pay for this sale at most: 15 to 60 percent over the start price. */
export const limitOf = (lot: LotSummary, demo: Demo) => lot.startCents * (1.15 + 0.45 * chance(`${lot.lot} ${demo.name}`));

/** Asked once a second for every lot: does one of them bid now? They answer a person quickly, and let a full room get on with it. */
export function demoBid(lot: LotSummary, demos: Demo[], people: number, random = Math.random): { guest: string; lot: number; cents: number } | undefined {
  if (!lot.open) return undefined;
  const against = lot.leader !== null && !demos.some((d) => d.paddle === lot.leader);
  if (random() >= (against ? 1 / 6 : 1 / 30) / (people >= CROWD ? 4 : 1)) return undefined;
  const willing = demos.filter((d) => d.paddle !== lot.leader && limitOf(lot, d) >= lot.nextCents);
  const one = willing[Math.floor(random() * willing.length)];
  return one && { guest: one.guest, lot: lot.lot, cents: lot.nextCents };
}
