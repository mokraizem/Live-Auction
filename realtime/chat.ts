import type { Sql } from "postgres";
import type { ChatMessage, Reaction, Refusal } from "../lib/messages.ts";

const SHOWN = 60;

/** Messages as the room sees them, without guest ids. */
async function read(sql: Sql, where: ReturnType<Sql>): Promise<ChatMessage[]> {
  const rows = await sql<(ChatMessage & { photo: string | null })[]>`
    select m.id, m.name, m.paddle, (select photo from guests where guests.id = m.guest) as photo, m.text, (extract(epoch from m.at) * 1000)::float8 as at,
      case when r.id is not null then json_build_object('name', r.name, 'paddle', r.paddle, 'text', r.text) end as reply,
      coalesce((select json_object_agg(reaction, paddles) from (
        select reaction, json_agg(paddle order by paddle) as paddles
        from reactions join guests on guests.id = guest where message = m.id group by reaction) x), '{}') as reactions
    from messages m left join messages r on r.id = m.reply
    where ${where} order by m.at desc limit ${SHOWN}`;
  return rows.map(({ photo, ...message }) => (photo ? { ...message, photo } : message));
}

/** The last messages in an item's chat, oldest first. */
export const readChat = async (sql: Sql, item: string) => (await read(sql, sql`m.item = ${item}`)).reverse();

export async function say(
  sql: Sql,
  guest: string,
  { id, item, text, reply }: { id: string; item: string; text: string; reply: string | null },
): Promise<{ refused: Refusal } | { repeated: true } | { said: ChatMessage }> {
  // The name comes from the session. An answer must be to a message in the same chat.
  const [saved] = await sql`
    insert into messages (id, item, guest, name, paddle, text, reply)
    select ${id}, ${item}, id, name, paddle, ${text}, (select m.id from messages m where m.id = ${reply} and m.item = ${item})
    from guests where id = ${guest} and name is not null and expires_at > clock_timestamp() and not blocked
    on conflict (id) do nothing returning id`;
  if (saved) return { said: (await read(sql, sql`m.id = ${id}`))[0]! };

  const [me] = await sql`select name from guests where id = ${guest} and expires_at > clock_timestamp() and not blocked`;
  if (!me) return { refused: "signed-out" };
  if (!me.name) return { refused: "no-paddle" };
  const [earlier] = await sql`select from messages where id = ${id} and guest = ${guest}`;
  return earlier ? { repeated: true } : { refused: "invalid" };
}

/** Gives or takes back a reaction. `items` are the chats this guest is in: nobody reacts from outside. */
export async function react(
  sql: Sql,
  guest: string,
  { id, reaction, on }: { id: string; reaction: Reaction; on: boolean },
  items: string[],
): Promise<{ refused: Refusal } | { item: string; reactions: ChatMessage["reactions"] }> {
  const [me] = await sql`select name from guests where id = ${guest} and expires_at > clock_timestamp() and not blocked`;
  if (!me) return { refused: "signed-out" };
  if (!me.name) return { refused: "no-paddle" };
  const [message] = await sql`select item from messages where id = ${id} and item = any(${items})`;
  if (!message) return { refused: "not-found" };
  if (on) await sql`insert into reactions (message, guest, reaction) values (${id}, ${guest}, ${reaction}) on conflict do nothing`;
  else await sql`delete from reactions where message = ${id} and guest = ${guest} and reaction = ${reaction}`;
  const [now] = await read(sql, sql`m.id = ${id}`);
  return now ? { item: message.item, reactions: now.reactions } : { refused: "not-found" };
}

export const forgetOld = (sql: Sql) => sql`delete from messages where at < now() - interval '1 day'`;

/** Which chat it was in, or undefined if it was gone already. */
export async function removeMessage(sql: Sql, id: string) {
  const [row] = await sql`delete from messages where id = ${id} returning item`;
  return row?.item as string | undefined;
}

export const clearChat = (sql: Sql, item: string) => sql`delete from messages where item = ${item}`;
