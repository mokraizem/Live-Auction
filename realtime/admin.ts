import { randomInt } from "node:crypto";
import type { Sql } from "postgres";
import type { AdminChat, AdminItem, AdminMessage, Item, Overview, Person, PersonBid, Refusal } from "../lib/messages.ts";

const HOURS = 24;
const PEOPLE_SHOWN = 100;

export async function isAdmin(sql: Sql, guest: string) {
  return (await sql`select from guests where id = ${guest} and role = 'admin' and not blocked`).length > 0;
}

export async function overview(sql: Sql, online: number): Promise<Overview> {
  const [counts] = await sql`
    select count(*) filter (where email is not null)::int as accounts, count(*) filter (where email is null and name is not null)::int as guests,
      (select count(*)::int from lots where claim_until is not null) as waiting
    from guests where email is not null or expires_at < 'infinity'`;
  const hours = await sql<Overview["hours"]>`
    select (extract(epoch from hour) * 1000)::float8 as at, count(lots.id)::int as sold, coalesce(sum(price_cents), 0)::float8 as cents
    from generate_series(date_trunc('hour', now()) - ${HOURS - 1} * interval '1 hour', date_trunc('hour', now()), interval '1 hour') hour
    left join lots on price_cents is not null and settled_at >= hour and settled_at < hour + interval '1 hour'
    group by hour order by hour`;
  return { online, accounts: counts!.accounts, guests: counts!.guests, waiting: counts!.waiting, hours: [...hours] };
}

export async function listItems(sql: Sql): Promise<AdminItem[]> {
  return sql<AdminItem[]>`
    select slug, title, kind, made, condition, start_cents as "startCents", step_cents as "stepCents", run_seconds as "runSeconds", again, on_sale as "onSale", picture,
      (select count(*)::int from lots where item = slug and settled_at is not null and price_cents is not null) as sold
    from items where not deleted order by on_sale desc, title`;
}

/** Returns the slug, or undefined if there is no such item. A new one is not on sale yet: it needs a picture first. */
export async function saveItem(sql: Sql, { slug, ...item }: Omit<Item, "slug"> & { slug: string | null }): Promise<string | undefined> {
  const row = { title: item.title, kind: item.kind, made: item.made, condition: item.condition, start_cents: item.startCents, step_cents: item.stepCents, run_seconds: item.runSeconds, again: item.again };
  if (slug) return (await sql`update items set ${sql(row)} where slug = ${slug} and not deleted returning slug`)[0]?.slug;
  // Letters and dashes only, like every other address, and four letters more so that two chairs can both be sold.
  const words = item.title.normalize("NFD").toLowerCase().replace(/[^a-z]+/g, "-").replace(/^-|-$/g, "").slice(0, 34);
  const tail = Array.from({ length: 4 }, () => String.fromCharCode(97 + randomInt(26))).join("");
  return (await sql`insert into items ${sql({ ...row, slug: words ? `${words}-${tail}` : tail, on_sale: false })} returning slug`)[0]!.slug;
}

/** Off sale ends a running sale at once, and nobody gets it. */
export async function putOnSale(sql: Sql, slug: string, on: boolean): Promise<Refusal | undefined> {
  return sql.begin(async (tx) => {
    const [item] = await tx`select picture, on_sale from items where slug = ${slug} and not deleted for update`;
    if (!item) return "not-found";
    if (on && !item.picture) return "no-picture";
    if (item.on_sale === on) return undefined;
    await tx`update items set on_sale = ${on}, on_sale_at = clock_timestamp() where slug = ${slug}`;
    if (!on) await tx`update lots set open = false, leader = null, price_cents = null, settled_at = clock_timestamp(), version = version + 1 where item = ${slug} and open`;
    return undefined;
  }) as Promise<Refusal | undefined>;
}

/** For an item that is off sale already. What people won stays theirs. */
export async function deleteItem(sql: Sql, slug: string) {
  await sql`update items set deleted = true where slug = ${slug} and not on_sale`;
  await sql`delete from messages where item = ${slug}`;
}

export async function listPeople(sql: Sql, search: string, online: Set<string>): Promise<Person[]> {
  const words = `%${search.replace(/[\\%_]/g, "\\$&")}%`;
  const rows = await sql`
    select id, name, paddle, photo, email, role = 'admin' as admin, blocked, (extract(epoch from joined_at) * 1000)::float8 as "joinedAt",
      (select count(*)::int from bids where guest = guests.id) as bids,
      (select count(*)::int from lots where leader = guests.id and settled_at is not null) as won
    from guests where name is not null and (email is not null or expires_at < 'infinity')
      and (${search} = '' or name ilike ${words} or email ilike ${words} or paddle::text = ${search})
    order by blocked desc, email is null, joined_at desc limit ${PEOPLE_SHOWN}`;
  return rows.map(({ photo, ...row }) => ({ ...row, ...(photo && { photo }), online: online.has(row.id) })) as Person[];
}

export async function bidsOf(sql: Sql, guest: string): Promise<PersonBid[]> {
  return sql<PersonBid[]>`
    select item, title, cents, (extract(epoch from at) * 1000)::float8 as at
    from bids join lots on lots.id = lot join items on slug = item where guest = ${guest} order by at desc limit 30`;
}

/** Admins cannot be blocked, so nobody can lock the last one out. */
export async function block(sql: Sql, id: string, on: boolean): Promise<Refusal | undefined> {
  const { count } = await sql`update guests set blocked = ${on} where id = ${id} and role <> 'admin'`;
  return count ? undefined : "not-allowed";
}

/** Every chat somebody wrote in, the liveliest first. */
export async function listChats(sql: Sql): Promise<AdminChat[]> {
  return sql<AdminChat[]>`
    select item, title, kind, picture, count(*)::int as count,
      (array_agg(json_build_object('name', name, 'text', text, 'at', (extract(epoch from at) * 1000)::float8) order by at desc))[1] as last
    from messages join items on slug = item group by slug, item order by max(at) desc`;
}

/** One chat with who wrote what, newest first. */
export async function openChat(sql: Sql, item: string): Promise<AdminMessage[]> {
  const rows = await sql`
    select m.id, m.guest, m.name, m.paddle, photo, coalesce(role = 'admin', false) as admin, coalesce(blocked, false) as blocked, m.text, (extract(epoch from m.at) * 1000)::float8 as at,
      case when r.id is not null then json_build_object('name', r.name, 'text', r.text) end as reply
    from messages m left join guests on guests.id = m.guest left join messages r on r.id = m.reply
    where m.item = ${item} order by m.at desc limit 300`;
  return rows.map(({ photo, ...row }) => ({ ...row, ...(photo && { photo }) })) as AdminMessage[];
}
