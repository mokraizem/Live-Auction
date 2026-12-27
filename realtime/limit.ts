/** Lets each key through `perSecond` times a second on average, and up to `burst` at once. */
// shortcut: counted in memory, so it holds for one server process; move it to a shared store when there are two.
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
