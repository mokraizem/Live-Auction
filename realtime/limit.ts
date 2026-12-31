import type { Sql } from "postgres";

/** Lets each key through `perSecond` times a second on average, and up to `burst` at once. */
// Counted in memory, so each server counts for itself. For what someone could guess or fill up, use triesLeft.
export class Limit {
  #seen = new Map<string, { left: number; at: number }>();
  #perSecond: number;
  #burst: number;

  constructor(perSecond: number, burst: number) {
    this.#perSecond = perSecond;
    this.#burst = burst;
  }

  #left(key: string, now: number) {
    const entry = this.#seen.get(key);
    return entry ? Math.min(this.#burst, entry.left + ((now - entry.at) / 1000) * this.#perSecond) : this.#burst;
  }

  allows(key: string, now = Date.now()) {
    const left = this.#left(key, now);
    this.#seen.set(key, { left: left < 1 ? left : left - 1, at: now });
    return left >= 1;
  }

  /** Forgets keys that are back to full, so the list cannot grow for ever. */
  prune(now = Date.now()) {
    for (const key of this.#seen.keys()) if (this.#left(key, now) >= this.#burst) this.#seen.delete(key);
  }
}

/** Counts a try in the database, and says whether it is one of the first `most` within these minutes. */
export async function triesLeft(sql: Sql, key: string, most: number, minutes: number) {
  const [row] = await sql`
    insert into tries as t values (${key}, 1, now() + ${minutes} * interval '1 minute')
    on conflict (key) do update set count = case when t.until > now() then t.count + 1 else 1 end, until = case when t.until > now() then t.until else excluded.until end
    returning count`;
  return row!.count <= most;
}
