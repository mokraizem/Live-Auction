import type { Sql, TransactionSql } from "postgres";
import type { Bid, Claim, LotState, LotSummary, Owned, Refusal, Sale, Winner } from "../lib/messages.ts";

const LATE = 15; // a bid with less than this many seconds left moves the close to this many seconds from now
export const SOLD_SHOWN = 6;
const KEPT_DAYS = 7;
const CLAIM_MINUTES = 5; // for a guest who won to sign in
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
    const [guest] = await tx`select name, paddle, role from guests where id = ${guestId} and expires_at > clock_timestamp() and not blocked`;
    if (!guest) return { refused: "signed-out" };
    if (guest.role === "admin") return { refused: "not-allowed" }; // they run the sale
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

export type Closed = { lot: number; item: string; version: number; winner: Winner | null; claimUntil: number | null };

/** The highest bidder below a price, at their own highest bid. Accounts and demo bidders never expire, so they are there to keep it; a guest has to sign in first. */
const nextBidder = (sql: Sql | TransactionSql, lot: number, below: number) => sql`
  select guest, max(cents) as cents, expires_at = 'infinity' as keeps from bids join guests on guests.id = guest
  where lot = ${lot} and not blocked and role <> 'admin' and expires_at > clock_timestamp()
  group by guest, expires_at having max(cents) < ${below} order by cents desc limit 1`;

/** Closes every lot whose time is up, and passes on every lot whose winner did not sign in. The times are in the database, so a restart forgets nothing. */
export async function settleDue(sql: Sql): Promise<{ closed: Closed; guests: string[] }[]> {
  return sql.begin(async (tx) => {
    const due = await tx`
      select id, open, price_cents, leader, coalesce(claim_until, ends_at) as due from lots
      where (open and ends_at <= clock_timestamp()) or claim_until <= clock_timestamp() for update skip locked`;
    const news = [];
    for (const { id, open, price_cents, leader, due: at } of due) {
      const [next] = await nextBidder(tx, id, open ? 2 ** 31 - 1 : price_cents);
      const [lot] = await tx`
        update lots set open = false, version = version + 1, leader = ${next?.guest ?? null}, price_cents = ${next?.cents ?? null},
          claim_until = ${next && !next.keeps ? tx`clock_timestamp() + ${CLAIM_MINUTES} * interval '1 minute'` : null},
          settled_at = ${next && !next.keeps ? null : at}
        where id = ${id} returning *`;
      news.push({ closed: await describe(tx, lot!), guests: [...new Set([leader, next?.guest])].filter((g) => g) as string[] });
    }
    return news;
  }) as unknown as Promise<{ closed: Closed; guests: string[] }[]>;
}

/** This person is an account now, so what they won is theirs. */
export async function keepClaims(sql: Sql, account: string): Promise<Closed[]> {
  const lots = await sql`
    update lots set claim_until = null, settled_at = clock_timestamp(), version = version + 1
    where leader = ${account} and claim_until > clock_timestamp()
      and not exists (select from guests where id = ${account} and role = 'admin') returning *`;
  return Promise.all(lots.map((lot) => describe(sql, lot)));
}

async function describe(sql: Sql | TransactionSql, lot: Record<string, any>): Promise<Closed> {
  const [row] = await sql`select ${winnerOf(sql)} as winner from lots where id = ${lot.id}`;
  return { lot: lot.id, item: lot.item, version: lot.version, winner: row!.winner, claimUntil: lot.claim_until?.getTime() ?? null };
}

/** What this guest won and still has to sign in for. */
export async function claimsOf(sql: Sql, guest: string): Promise<Claim[]> {
  const rows = await sql`
    select lots.id, item, title, kind, picture, price_cents, claim_until from lots join items on slug = item
    where leader = ${guest} and claim_until > clock_timestamp() order by claim_until`;
  return Promise.all(
    rows.map(async (row) => {
      const [next] = await sql`select paddle, n.cents from (${nextBidder(sql, row.id, row.price_cents)}) n join guests on guests.id = n.guest`;
      return { lot: row.id, item: row.item, title: row.title, kind: row.kind, picture: row.picture, cents: row.price_cents, until: row.claim_until.getTime(), next: next ? { paddle: next.paddle, cents: next.cents } : null };
    }),
  );
}

/** What someone won, newest first. */
export async function ownedBy(sql: Sql, guest: string): Promise<Owned[]> {
  return sql<Owned[]>`
    select lots.id as lot, item, title, kind, made, picture, deleted, price_cents as cents, (extract(epoch from settled_at) * 1000)::float8 as at
    from lots join items on slug = item where leader = ${guest} and settled_at is not null order by settled_at desc limit 200`;
}

/** Puts items without an open lot back on sale, and takes sold ones off that are sold only once. A sale nobody bid on is run again instead of piling up. */
export async function openDue(sql: Sql): Promise<{ opened: string[]; gone: boolean }> {
  return sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(2)`;
    const last = tx`select * from lots where item = slug order by id desc limit 1`;
    const rested = tx`last.settled_at < clock_timestamp() - ${PAUSE} * interval '1 second'`;
    const { count } = await tx`
      update items set on_sale = false where slug in (
        select slug from items join lateral (${last}) last on true where on_sale and not again and last.price_cents is not null and last.settled_at > on_sale_at and ${rested})`;
    const due = await tx`
      select slug, run_seconds, last.id, last.price_cents is null and not exists (select from bids where lot = last.id) as unused
      from items left join lateral (${last}) last on true
      where on_sale and (last.id is null or ${rested})`;
    for (const { slug, run_seconds, id, unused } of due) {
      const seconds = tx`clock_timestamp() + ${run_seconds} * interval '1 second'`;
      if (id && unused) await tx`update lots set open = true, settled_at = null, version = version + 1, ends_at = ${seconds} where id = ${id}`;
      else await tx`insert into lots (item, ends_at) values (${slug}, ${seconds})`;
    }
    return { opened: due.map((row) => row.slug), gone: count > 0 };
  }) as Promise<{ opened: string[]; gone: boolean }>;
}

const winnerOf = (sql: Sql | TransactionSql) => sql`(
  select json_strip_nulls(json_build_object('name', bids.name, 'paddle', bids.paddle, 'cents', cents, 'photo', photo))
  from bids left join guests on guests.id = guest where not open and lot = lots.id and cents = lots.price_cents)`;

const lastBids = (sql: Sql | TransactionSql) => sql`
  coalesce((select json_agg(b) from (
    select name, paddle, cents, (extract(epoch from at) * 1000)::bigint as at
    from bids where lot = lots.id order by cents desc limit 100) b), '[]')`;

/** The latest sale of an item, as the room sees it. No guest ids: they stay on the server. */
export async function readLot(sql: Sql | TransactionSql, item: string): Promise<LotState | undefined> {
  // One statement, so the price and the bids are from the same moment.
  const [row] = await sql`
    select lots.*, title, kind, made, condition, picture, again and on_sale as again, start_cents, step_cents,
      ${winnerOf(sql)} as winner, ${lastBids(sql)} as bids
    from lots join items on slug = item where item = ${item} and not deleted order by id desc limit 1`;
  if (!row) return undefined;
  return {
    lot: row.id,
    item,
    title: row.title,
    kind: row.kind,
    made: row.made,
    condition: row.condition,
    picture: row.picture,
    open: row.open,
    endsAt: row.ends_at.getTime(),
    startCents: row.start_cents,
    nextCents: row.price_cents === null ? row.start_cents : row.price_cents + row.step_cents,
    stepCents: row.step_cents,
    version: row.version,
    again: row.again,
    winner: row.winner,
    claimUntil: row.claim_until?.getTime() ?? null,
    bids: row.bids,
  };
}

/** The latest sale of every item, or of one, without its bids. */
export async function readBoard(sql: Sql, item?: string): Promise<LotSummary[]> {
  const rows = await sql`
    select distinct on (item) lots.*, title, kind, made, condition, picture, start_cents, step_cents,
      (select count(*)::int from bids where lot = lots.id) as bids,
      (select paddle from bids where lot = lots.id and cents = price_cents) as leader
    from lots join items on slug = item where on_sale ${item ? sql`and item = ${item}` : sql``} order by item, id desc`;
  return rows.map((row) => ({
    lot: row.id,
    item: row.item,
    title: row.title,
    kind: row.kind,
    made: row.made,
    condition: row.condition,
    picture: row.picture,
    open: row.open,
    endsAt: row.ends_at.getTime(),
    startCents: row.start_cents,
    cents: row.price_cents ?? row.start_cents,
    nextCents: row.price_cents === null ? row.start_cents : row.price_cents + row.step_cents,
    leader: row.leader,
    claimUntil: row.claim_until?.getTime() ?? null,
    bids: row.bids,
    version: row.version,
  }));
}

/** The last few lots that found a buyer, newest first, or one of them. */
export async function readSold(sql: Sql, most: number, lot?: number): Promise<Sale[]> {
  const rows = await sql`
    select lots.*, title, kind, picture, start_cents, step_cents, ${winnerOf(sql)} as winner, ${lastBids(sql)} as bids,
      exists (select from bids where lot = lots.id and cents > price_cents) as passed
    from lots join items on slug = item
    where settled_at is not null and price_cents is not null and not deleted ${lot ? sql`and id = ${lot}` : sql``}
    order by settled_at desc limit ${most}`;
  return rows.map((row) => ({
    lot: row.id,
    item: row.item,
    title: row.title,
    kind: row.kind,
    endedAt: row.settled_at.getTime(),
    startCents: row.start_cents,
    stepCents: row.step_cents,
    picture: row.picture,
    winner: row.winner,
    passed: row.passed,
    bids: row.bids,
  }));
}

/** Something sells every minute, so sales do not stay forever, except what someone with an account won. */
export async function forgetSales(sql: Sql) {
  await sql.begin(async (tx) => {
    const old = tx`select id from lots where settled_at < now() - ${KEPT_DAYS} * interval '1 day'
      and not exists (select from guests where guests.id = leader and email is not null)`;
    await tx`delete from bids where lot in (${old})`;
    await tx`delete from lots where id in (${old})`;
  });
}

/** The open lots this guest has bid on. */
export async function lotsOf(sql: Sql, guest: string): Promise<number[]> {
  const rows = await sql`select distinct lot from bids join lots on lots.id = lot where guest = ${guest} and open`;
  return rows.map((row) => row.lot);
}
