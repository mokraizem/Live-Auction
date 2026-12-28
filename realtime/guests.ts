import { createHash, randomBytes } from "node:crypto";
import postgres, { type Sql } from "postgres";
import type { Bidder, Refusal } from "../lib/messages.ts";

const DAYS = 7;
const production = process.env.NODE_ENV === "production";
// The __Host- prefix makes browsers insist on HTTPS and on this exact host.
const COOKIE = production ? "__Host-session" : "session";

const hash = (secret: string) => createHash("sha256").update(secret).digest();

export const secretFrom = (cookies = "") =>
  cookies.split("; ").find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1) ?? "";

export const cookieFor = (secret: string) =>
  `${COOKIE}=${secret}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${secret ? DAYS * 86400 : 0}${production ? "; Secure" : ""}`;

export async function createGuest(sql: Sql) {
  const secret = randomBytes(32).toString("base64url");
  await sql`insert into guests (secret_hash, expires_at) values (${hash(secret)}, now() + ${DAYS} * interval '1 day')`;
  return secret;
}

export type Guest = { id: string; me: Bidder | null };

const toBidder = (row: { name?: string; paddle?: number } | undefined) => (row?.name ? { name: row.name, paddle: row.paddle! } : null);

/** The guest behind a secret, or undefined if there is no live session. */
export async function findGuest(sql: Sql, secret: string): Promise<Guest | undefined> {
  if (!secret) return undefined;
  const [guest] = await sql`select id, name, paddle from guests where secret_hash = ${hash(secret)} and expires_at > now()`;
  return guest && { id: guest.id, me: toBidder(guest) };
}

/** Starts the seven days again. */
export async function renewGuest(sql: Sql, id: string) {
  await sql`update guests set expires_at = now() + ${DAYS} * interval '1 day' where id = ${id}`;
}

export async function takenPaddles(sql: Sql) {
  const rows = await sql`select paddle from guests where paddle is not null order by paddle`;
  return rows.map((row) => row.paddle as number);
}

export async function livingGuests(sql: Sql, ids: string[]) {
  const rows = await sql`select id from guests where id = any(${ids}) and expires_at > now()`;
  return new Set(rows.map((row) => row.id as string));
}

export async function deleteGuest(sql: Sql, id: string) {
  await sql`delete from guests where id = ${id}`;
}

export async function deleteExpired(sql: Sql) {
  await sql`delete from guests where expires_at <= now()`;
}

export async function takePaddle(sql: Sql, id: string, { name, paddle }: Bidder): Promise<Refusal | undefined> {
  try {
    const [guest] = await sql`select name from guests where id = ${id} and expires_at > now()`;
    if (!guest) return "signed-out";
    const { count } = await sql`update guests set name = ${name}, paddle = ${paddle} where id = ${id} and name is null`;
    return count ? undefined : "has-paddle";
  } catch (error) {
    if (error instanceof postgres.PostgresError && error.constraint_name === "guests_paddle_key") return "paddle-taken";
    throw error;
  }
}
