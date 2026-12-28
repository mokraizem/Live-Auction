// The server's bid rules on two example bids, for "Two bids, one instant". The real ones are in realtime/auction.ts.

export type Try = { who: "you" | "them"; at: number; cents: number };
export type Verdict = Try & { result: "counts" | "too-low" | "closed"; least: number; tied: boolean; extends: boolean };

export const START = 30_000;
export const STEP = 1_000;
export const CLOSE = 600; // ms on the time line
const LATE = 15_000;

/** Takes the bids one at a time, in the order they arrived. */
export function settle(tries: Try[]): Verdict[] {
  let price = START;
  let close = CLOSE;
  return tries
    .toSorted((a, b) => a.at - b.at)
    .map((bid, i, all) => {
      const least = price + STEP;
      const result = bid.at >= close ? "closed" : bid.cents < least ? "too-low" : "counts";
      if (result === "counts") {
        price = bid.cents;
        close = bid.at + LATE;
      }
      return { ...bid, result, least, tied: all[i - 1]?.at === bid.at, extends: result === "counts" };
    });
}
