import type { Kind } from "./kinds.ts";

export type Bid = { paddle: number; cents: number };
export type Lot = {
  id: string;
  title: string;
  kind: Kind;
  made: string;
  condition: string;
  bids: Bid[]; // oldest first, never empty
  stepCents: number;
  endsAt?: number; // set in the browser, so the server's page has no clock to disagree with
};

export const ME = 27;
export const LATE = 15_000;

export const top = (lot: Lot) => lot.bids.at(-1)!;
export const nextBid = (lot: Lot) => top(lot).cents + lot.stepCents;
export const isClosed = (lot: Lot, now: number) => lot.endsAt !== undefined && lot.endsAt <= now;

/** The lot after a bid, or the same lot if the bid does not count. Only for this design page: the server decides from step 3. */
export function withBid(lot: Lot, bid: Bid, now: number): Lot {
  if (isClosed(lot, now) || top(lot).paddle === bid.paddle || bid.cents < nextBid(lot)) return lot;
  return { ...lot, bids: [...lot.bids, bid], endsAt: lot.endsAt && Math.max(lot.endsAt, now + LATE) };
}
