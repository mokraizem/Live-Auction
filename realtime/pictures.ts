import type { Sql } from "postgres";

/** Decided by the first bytes, not by what the sender calls it. SVG is left out because it can carry scripts. */
export function typeOf(bytes: Buffer) {
  if (bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return "image/jpeg";
  if (bytes.subarray(0, 8).equals(Buffer.from("\x89PNG\r\n\x1a\n", "latin1"))) return "image/png";
  if (bytes.toString("latin1", 0, 4) === "RIFF" && bytes.toString("latin1", 8, 12) === "WEBP") return "image/webp";
  return undefined;
}

export async function readPicture(sql: Sql, id: string) {
  const [row] = await sql`select type, bytes from pictures where id = ${id}`;
  return row as { type: string; bytes: Buffer } | undefined;
}

export async function savePhoto(sql: Sql, guest: string, type: string, bytes: Buffer): Promise<string> {
  const [row] = await sql`
    with kept as (insert into pictures (type, bytes) values (${type}, ${bytes}) returning id)
    update guests set photo = kept.id from kept where guests.id = ${guest} returning photo`;
  return row!.photo;
}

export const removePhoto = (sql: Sql, guest: string) => sql`update guests set photo = null where id = ${guest}`;

/** False if there is no such item. */
export async function saveItemPicture(sql: Sql, slug: string, type: string, bytes: Buffer) {
  const { count } = await sql`
    with kept as (insert into pictures (type, bytes) values (${type}, ${bytes}) returning id)
    update items set picture = '/pictures/' || kept.id from kept where slug = ${slug}`;
  return count > 0;
}
