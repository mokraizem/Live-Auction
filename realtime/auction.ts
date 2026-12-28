import type { Sql, TransactionSql } from "postgres";
import type { Bid, Bidder, LotState, LotSummary, Refusal, Sale } from "../lib/messages.ts";

const LATE = 15; // a bid with less than this many seconds left moves the close to this many seconds from now
export const SOLD_SHOWN = 6;
const KEPT_DAYS = 7;
const PAUSE = 20; // seconds between a sale and the next sale of the same item

export type Accepted = { item: string; version: number; endsAt: number; nextCents: number; bid: Bid; outbid: string | null };

export async function placeBid(
  sql: Sql,
  guestId: string,
  { id, lot: lotId, cents }: { id: string; lot: number; cents: number },
): Promise<{ refused: Refusal } | { repeated: true } | { accepted: Accepted }> {
  return sql.begin(async (tx) => {
    // The next bid on this lot waits on this line until this one is finished.
    const [lot] = await tx`
      select lots.*, start_cents, step_cents from lots join items on slug = item
      where id = ${lotId} for update of lots`;
    if (!lot) return { refused: "not-found" };

    const [earlier] = await tx`select guest, lot, cents from bids where id = ${id}`;
    if (earlier) {
      const same = earlier.guest === guestId && earlier.lot === lotId && earlier.cents === cents;
      return same ? { repeated: true } : { refused: "invalid" };
    }

    // clock_timestamp(), because now() is when the transaction began, before the wait above.
    const [guest] = await tx`select name, paddle from guests where id = ${guestId} and expires_at > clock_timestamp()`;
    if (!guest) return { refused: "signed-out" };
    if (!guest.name) return { refused: "no-paddle" };

    const [{ late }] = (await tx`select ${lot.ends_at}::timestamptz <= clock_timestamp() as late`) as unknown as [{ late: boolean }];
    if (!lot.open || late) return { refused: "closed" };
    if (lot.leader === guestId) return { refused: "leading" };
    if (cents < (lot.price_cents === null ? lot.start_cents : lot.price_cents + lot.step_cents)) return { refused: "too-low" };

    const [bid] = await tx`
      insert into bids (id, lot, guest, name, paddle, cents)
      values (${id}, ${lotId}, ${guestId}, ${guest.name}, ${guest.paddle}, ${cents}) returning at`;
    const [after] = await tx`
      update lots set price_cents = ${cents}, leader = ${guestId}, version = version + 1,
        ends_at = greatest(ends_at, clock_timestamp() + ${LATE} * interval '1 second')
      where id = ${lotId} returning version, ends_at`;
    return {
      accepted: {
        item: lot.item,
        version: after!.version,
        endsAt: after!.ends_at.getTime(),
        nextCents: cents + lot.step_cents,
        bid: { name: guest.name, paddle: guest.paddle, cents, at: bid!.at.getTime() },
        outbid: lot.leader,
      },
    };
  }) as ReturnType<typeof placeBid>;
}

export type Closed = { lot: number; item: string; version: number; winner: (Bidder & { cents: number }) | null };

/** Closes every lot whose time is up. The time is in the database, so a restart forgets nothing. */
export async function closeDue(sql: Sql): Promise<Closed[]> {
  const rows = await sql`
    with due as (
      select id from lots where open and ends_at <= clock_timestamp() for update skip locked
    ), closed as (
      update lots set open = false, version = version + 1 from due where lots.id = due.id returning lots.*
    )
    select closed.id, item, version, name, paddle, cents
    from closed left join bids on bids.lot = closed.id and bids.cents = closed.price_cents`;
  return rows.map(({ id, item, version, name, paddle, cents }) => ({ lot: id, item, version, winner: name ? { name, paddle, cents } : null }));
}

/** Puts items without an open lot back on sale. A sale nobody bid on is run again instead of piling up. */
export async function openDue(sql: Sql): Promise<string[]> {
  return sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(2)`;
    const due = await tx`
      select slug, run_seconds, last.id, last.price_cents from items
      left join lateral (select * from lots where item = slug order by id desc limit 1) last on true
      where last.id is null or (not last.open and last.ends_at < clock_timestamp() - ${PAUSE} * interval '1 second')`;
    for (const { slug, run_seconds, id, price_cents } of due) {
      const seconds = tx`clock_timestamp() + ${run_seconds} * interval '1 second'`;
      if (id && price_cents === null) await tx`update lots set open = true, version = version + 1, ends_at = ${seconds} where id = ${id}`;
      else await tx`insert into lots (item, ends_at) values (${slug}, ${seconds})`;
    }
    return due.map((row) => row.slug);
  }) as Promise<string[]>;
}

const lastBids = (sql: Sql | TransactionSql) => sql`
  coalesce((select json_agg(b) from (
    select name, paddle, cents, (extract(epoch from at) * 1000)::bigint as at
    from bids where lot = lots.id order by cents desc limit 100) b), '[]')`;

/** The latest sale of an item, as the room sees it. No guest ids: they stay on the server. */
export async function readLot(sql: Sql | TransactionSql, item: string): Promise<LotState | undefined> {
  // One statement, so the price and the bids are from the same moment.
  const [row] = await sql`
    select lots.*, title, kind, made, condition, start_cents, step_cents,
      ${lastBids(sql)} as bids
    from lots join items on slug = item where item = ${item} order by id desc limit 1`;
  if (!row) return undefined;
  return {
    lot: row.id,
    item,
    title: row.title,
    kind: row.kind,
    made: row.made,
    condition: row.condition,
    open: row.open,
    endsAt: row.ends_at.getTime(),
    startCents: row.start_cents,
    nextCents: row.price_cents === null ? row.start_cents : row.price_cents + row.step_cents,
    stepCents: row.step_cents,
    version: row.version,
    bids: row.bids,
  };
}

/** The latest sale of every item, or of one, without its bids. */
export async function readBoard(sql: Sql, item?: string): Promise<LotSummary[]> {
  const rows = await sql`
    select distinct on (item) lots.*, title, kind, made, condition, start_cents, step_cents,
      (select count(*)::int from bids where lot = lots.id) as bids,
      (select paddle from bids where lot = lots.id and cents = price_cents) as leader
    from lots join items on slug = item ${item ? sql`where item = ${item}` : sql``} order by item, id desc`;
  return rows.map((row) => ({
    lot: row.id,
    item: row.item,
    title: row.title,
    kind: row.kind,
    made: row.made,
    condition: row.condition,
    open: row.open,
    endsAt: row.ends_at.getTime(),
    startCents: row.start_cents,
    cents: row.price_cents ?? row.start_cents,
    nextCents: row.price_cents === null ? row.start_cents : row.price_cents + row.step_cents,
    leader: row.leader,
    bids: row.bids,
    version: row.version,
  }));
}

/** The last few lots that found a buyer, newest first, or one of them. */
export async function readSold(sql: Sql, most: number, lot?: number): Promise<Sale[]> {
  const rows = await sql`
    select lots.*, title, kind, start_cents, step_cents, ${lastBids(sql)} as bids
    from lots join items on slug = item
    where not open and price_cents is not null ${lot ? sql`and id = ${lot}` : sql``}
    order by ends_at desc limit ${most}`;
  return rows.map((row) => ({
    lot: row.id,
    item: row.item,
    title: row.title,
    kind: row.kind,
    endedAt: row.ends_at.getTime(),
    startCents: row.start_cents,
    stepCents: row.step_cents,
    bids: row.bids,
  }));
}

/** Demo bidders sell something every minute, so sales do not stay forever. */
export async function forgetSales(sql: Sql) {
  await sql.begin(async (tx) => {
    const old = tx`select id from lots where not open and ends_at < now() - ${KEPT_DAYS} * interval '1 day'`;
    await tx`delete from bids where lot in (${old})`;
    await tx`delete from lots where id in (${old})`;
  });
}

/** The open lots this guest has bid on. */
export async function lotsOf(sql: Sql, guest: string): Promise<number[]> {
  const rows = await sql`select distinct lot from bids join lots on lots.id = lot where guest = ${guest} and open`;
  return rows.map((row) => row.lot);
}
