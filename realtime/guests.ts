import { createHash, randomBytes } from "node:crypto";
import postgres, { type Sql, type TransactionSql } from "postgres";
import type { Account, Bidder, Refusal } from "../lib/messages.ts";

const DAYS = 7;
const LINK_MINUTES = 30;
const production = process.env.NODE_ENV === "production";
// The __Host- prefix makes browsers insist on HTTPS and on this exact host.
const COOKIE = production ? "__Host-session" : "session";

const hash = (secret: string) => createHash("sha256").update(secret).digest();
const newSecret = () => randomBytes(32).toString("base64url");
const isTaken = (error: unknown, constraint: string) => error instanceof postgres.PostgresError && error.constraint_name === constraint;

export const secretFrom = (cookies = "") =>
  cookies.split("; ").find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1) ?? "";

export const cookieFor = (secret: string) =>
  `${COOKIE}=${secret}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${secret ? DAYS * 86400 : 0}${production ? "; Secure" : ""}`;

/** A new browser session, for this person or for a new guest. */
export async function createSession(sql: Sql, guest?: string) {
  const secret = newSecret();
  await sql.begin(async (tx) => {
    const id = guest ?? (await tx`insert into guests (expires_at) values (now() + ${DAYS} * interval '1 day') returning id`)[0]!.id;
    await tx`insert into sessions values (${hash(secret)}, ${id}, now() + ${DAYS} * interval '1 day')`;
  });
  return secret;
}

export type Guest = { id: string; session: string; me: Bidder | null; account: Account | null; blocked: boolean };

const toBidder = ({ name, paddle, photo }: { name?: string; paddle?: number; photo?: string | null }): Bidder | null =>
  name ? { name, paddle: paddle!, ...(photo && { photo }) } : null;

/** The person behind a secret, or undefined if there is no live session. */
export async function findGuest(sql: Sql, secret: string): Promise<Guest | undefined> {
  if (!secret) return undefined;
  const [guest] = await sql`
    select guests.*, encode(secret_hash, 'hex') as session from sessions join guests on guests.id = guest
    where secret_hash = ${hash(secret)} and sessions.expires_at > now() and guests.expires_at > now()`;
  return guest && { id: guest.id, session: guest.session, me: toBidder(guest), account: guest.email && { email: guest.email, admin: guest.role === "admin" }, blocked: guest.blocked };
}

export async function readMe(sql: Sql, id: string) {
  const [row] = await sql`select name, paddle, photo from guests where id = ${id}`;
  return row ? toBidder(row) : null;
}

/** Starts the seven days again. */
export async function renewSession(sql: Sql, { id, session }: Guest) {
  await sql`update sessions set expires_at = now() + ${DAYS} * interval '1 day' where secret_hash = decode(${session}, 'hex')`;
  await sql`update guests set expires_at = now() + ${DAYS} * interval '1 day' where id = ${id} and email is null`;
}

export async function takenPaddles(sql: Sql | TransactionSql) {
  const rows = await sql`select paddle from guests where paddle is not null order by paddle`;
  return rows.map((row) => row.paddle as number);
}

/** Which of these sessions may still be used. */
export async function livingSessions(sql: Sql, sessions: string[]) {
  const rows = await sql`
    select encode(secret_hash, 'hex') as session from sessions join guests on guests.id = guest
    where secret_hash in (select decode(s, 'hex') from unnest(${sessions}::text[]) s) and sessions.expires_at > now() and guests.expires_at > now() and not blocked`;
  return new Set(rows.map((row) => row.session as string));
}

/** Signs one browser out. A guest has only that browser, so nothing of them is kept. */
export async function endSession(sql: Sql, { id, session }: Guest) {
  await sql`delete from sessions where secret_hash = decode(${session}, 'hex')`;
  await sql`delete from guests where id = ${id} and email is null`;
}

export async function deleteExpired(sql: Sql) {
  await sql`delete from guests where expires_at <= now()`;
  await sql`delete from sessions where expires_at <= now()`;
  await sql`delete from password_links where expires_at <= now()`;
  await sql`delete from tries where until <= now()`;
  await sql`delete from pictures where not exists (select from guests where photo = pictures.id) and not exists (select from items where picture = '/pictures/' || pictures.id)`;
}

export async function takePaddle(sql: Sql, id: string, { name, paddle }: Bidder): Promise<Refusal | undefined> {
  try {
    const [guest] = await sql`select name from guests where id = ${id} and expires_at > now() and not blocked`;
    if (!guest) return "signed-out";
    const { count } = await sql`update guests set name = ${name}, paddle = ${paddle} where id = ${id} and name is null`;
    return count ? undefined : "has-paddle";
  } catch (error) {
    if (isTaken(error, "guests_paddle_key")) return "paddle-taken";
    throw error;
  }
}

/** Turns a guest into an account. Their paddle, bids and messages stay theirs. */
// shortcut: 999 paddles for everybody together, one each; allow higher numbers when accounts come near that.
export async function makeAccount(sql: Sql, id: string, { email, name, passwordHash }: { email: string; name: string; passwordHash: string }): Promise<"email-taken" | "full" | undefined> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const taken = new Set(await takenPaddles(sql));
    const free = Array.from({ length: 999 }, (_, i) => i + 1).filter((paddle) => !taken.has(paddle));
    const paddle = free[Math.floor(Math.random() * free.length)] ?? null;
    try {
      const { count } = await sql`
        update guests set email = ${email}, password_hash = ${passwordHash}, name = ${name}, paddle = coalesce(paddle, ${paddle}), expires_at = 'infinity', joined_at = now()
        where id = ${id} and email is null and coalesce(paddle, ${paddle}) is not null`;
      return count ? undefined : "full";
    } catch (error) {
      if (isTaken(error, "guests_email_key")) return "email-taken";
      if (!isTaken(error, "guests_paddle_key")) throw error; // someone took that number just now
    }
  }
  return "full";
}

export async function findAccount(sql: Sql, email: string) {
  const [row] = await sql`select id, name, password_hash, blocked from guests where email = ${email}`;
  return row as { id: string; name: string; password_hash: string; blocked: boolean } | undefined;
}

/** What someone did as a guest becomes part of the account they sign in to. Returns the lots that look different now. */
export async function mergeGuest(sql: Sql, guest: string, account: string): Promise<string[]> {
  return sql.begin(async (tx) => {
    const lots = await tx`select item from lots where id in (select lot from bids where guest = ${guest}) and settled_at is null order by id for update`;
    const { name, paddle } = (await tx`select name, paddle from guests where id = ${account}`)[0]!;
    await tx`update lots set leader = ${account}, version = version + 1 where leader = ${guest}`;
    await tx`update bids set guest = ${account}, name = ${name}, paddle = ${paddle} where guest = ${guest}`;
    await tx`update messages set guest = ${account}, name = ${name}, paddle = ${paddle} where guest = ${guest}`;
    await tx`insert into reactions select message, ${account}, reaction from reactions where guest = ${guest} on conflict do nothing`;
    await tx`delete from guests where id = ${guest}`;
    return lots.map((lot) => lot.item);
  }) as Promise<string[]>;
}

export async function rename(sql: Sql, id: string, name: string) {
  await sql`update guests set name = ${name} where id = ${id} and name is not null`;
}

/** Only the newest link works. */
export async function createPasswordLink(sql: Sql, account: string) {
  const secret = newSecret();
  await sql.begin(async (tx) => {
    await tx`delete from password_links where guest = ${account}`;
    await tx`insert into password_links values (${hash(secret)}, ${account}, now() + ${LINK_MINUTES} * interval '1 minute')`;
  });
  return secret;
}

export async function isPasswordLink(sql: Sql, secret: string) {
  return (await sql`select from password_links where secret_hash = ${hash(secret)} and expires_at > now()`).length > 0;
}

/** Uses up the link, sets the password and signs every browser out. */
export async function setPassword(sql: Sql, secret: string, passwordHash: string): Promise<string | undefined> {
  return sql.begin(async (tx) => {
    const [link] = await tx`
      delete from password_links using guests where secret_hash = ${hash(secret)} and password_links.expires_at > now() and guests.id = guest and not blocked
      returning guest`;
    if (!link) return undefined;
    await tx`update guests set password_hash = ${passwordHash} where id = ${link.guest}`;
    await tx`delete from sessions where guest = ${link.guest}`;
    return link.guest;
  }) as Promise<string | undefined>;
}
