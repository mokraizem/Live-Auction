"use client";

import { useEffect, useState } from "react";
import type { Bidder, LotState, LotSummary, Refusal, ServerEvents } from "../lib/messages.ts";
import { useSaleroom } from "./Saleroom.tsx";

type People = { count: number; bidders: Bidder[] };

/** A lot, kept up to date while the page is open. After a break it starts again from the server's full state. */
export function useLot(item: string, first: LotState) {
  const { socket, connected } = useSaleroom();
  const [lot, setLot] = useState(first);
  const [people, setPeople] = useState<People>({ count: 0, bidders: [] });

  useEffect(() => {
    if (!socket || !connected) return;

    const join = () =>
      socket.emit("lot:join", { item }, (reply) => {
        if (reply.ok) setLot(reply.state);
      });

    const accepted: ServerEvents["bid:accepted"] = (news) => {
      if (news.item !== item) return;
      setLot((now) => {
        if (news.lot !== now.lot || news.version <= now.version) return now; // already in what we have
        if (news.version > now.version + 1) join(); // one got lost, so ask for everything
        return { ...now, version: news.version, endsAt: news.endsAt, nextCents: news.nextCents, bids: [news.bid, ...now.bids] };
      });
    };
    const closed: ServerEvents["lot:closed"] = (news) => {
      if (news.item === item) setLot((now) => (news.lot === now.lot ? { ...now, open: false, version: news.version } : now));
    };
    const opened: ServerEvents["lot:opened"] = (state) => {
      if (state.item === item) setLot(state);
    };
    const inRoom: ServerEvents["room:people"] = (news) => {
      if (news.item === item) setPeople(news);
    };

    socket.on("bid:accepted", accepted).on("lot:closed", closed).on("lot:opened", opened).on("room:people", inRoom);
    join();
    return () => {
      socket.off("bid:accepted", accepted).off("lot:closed", closed).off("lot:opened", opened).off("room:people", inRoom);
      if (socket.connected) socket.emit("lot:leave", { item }, () => {});
    };
  }, [socket, connected, item]);

  /** Sends a bid. If no answer comes it sends the same bid again: the id makes sure it counts once. */
  async function placeBid(cents: number): Promise<Refusal | "no-answer" | undefined> {
    const message = { id: crypto.randomUUID(), lot: lot.lot, cents };
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const reply = await socket!.timeout(4000).emitWithAck("bid:place", message);
        return reply.ok ? undefined : reply.reason;
      } catch {} // timed out
    }
    return "no-answer";
  }

  return { lot, people, placeBid };
}

/** Every item's latest sale, kept up to date. */
export function useBoard(first: LotSummary[]) {
  const { socket, connected } = useSaleroom();
  const [lots, setLots] = useState(first);

  useEffect(() => {
    if (!socket || !connected) return;
    const changed: ServerEvents["board:lot"] = (news) =>
      setLots((all) => all.map((lot) => (lot.item === news.item && (news.lot > lot.lot || (news.lot === lot.lot && news.version > lot.version)) ? news : lot)));
    socket.on("board:lot", changed);
    socket.emit("board:join", {}, (reply) => {
      if (reply.ok) setLots(reply.lots);
    });
    return () => {
      socket.off("board:lot", changed);
    };
  }, [socket, connected]);

  return lots;
}
