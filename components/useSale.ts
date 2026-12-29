"use client";

import { useEffect, useState } from "react";
import type { LotState } from "../lib/messages.ts";
import { useSecondsLeft } from "./Clock.tsx";
import { useSaleroom } from "./Saleroom.tsx";
import type { LotStatus } from "./Status.tsx";
import type { useBid } from "./useBid.tsx";
import { useLot } from "./useLot.ts";

/** Everything the stage shows about one lot: its state, your place in it, and who is being pointed at. */
export function useSale(first: LotState, { bid, waiting, problemWith }: ReturnType<typeof useBid>) {
  const { connected, me, offset } = useSaleroom();
  const { lot, people } = useLot(first.item, first);
  const [pointed, setPointed] = useState<number>();
  const [followed, setFollowed] = useState<number>();
  const [begun, setBegun] = useState(false); // the server's page cannot know the connection, so it does not say "Reconnecting"

  useEffect(() => {
    const timer = setTimeout(() => setBegun(true), 2500);
    return () => clearTimeout(timer);
  }, []);

  const leader = lot.open ? lot.bids[0] : (lot.winner ?? undefined);
  const endsAt = (lot.claimUntil ?? lot.endsAt) - offset;
  const left = useSecondsLeft(endsAt);

  const status: LotStatus = !lot.open
    ? lot.claimUntil ? "claim" : leader ? "sold" : "unsold"
    : !connected && begun ? "offline"
    : me && leader?.paddle === me.paddle ? "leading"
    : me && lot.bids.some((b) => b.paddle === me.paddle) ? "outbid"
    : left !== undefined && left <= 60 ? "closing"
    : "open";

  // Everyone here with a paddle, and whoever leads even if they have left.
  const others = people.bidders.filter((b) => b.paddle !== me?.paddle);
  const bidders = [...others, ...people.demo];
  if (leader && leader.paddle !== me?.paddle && !bidders.some((b) => b.paddle === leader.paddle)) bidders.push(leader);

  return {
    lot,
    count: people.count,
    people: others,
    demo: people.demo,
    bidders,
    leader,
    endsAt,
    status,
    me: me?.paddle,
    followed,
    highlighted: pointed ?? followed,
    point: setPointed,
    follow: (paddle: number) => setFollowed(followed === paddle ? undefined : paddle),
    waiting: waiting === lot.lot,
    problem: problemWith(lot.lot),
    canBid: lot.open && connected && waiting !== lot.lot && status !== "leading",
    bid: (cents: number) => bid(lot.lot, cents),
  };
}
