"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Bidder, Claim, LotState, LotSummary, Sale, ServerEvents } from "../lib/messages.ts";
import { useSaleroom } from "./Saleroom.tsx";

type People = { count: number; bidders: Bidder[]; demo: Bidder[] };

/** A lot, kept up to date while the page is open. After a break it starts again from the server's full state. */
export function useLot(item: string, first: LotState) {
  const { socket, connected } = useSaleroom();
  const [lot, setLot] = useState(first);
  const [people, setPeople] = useState<People>({ count: 0, bidders: [], demo: [] });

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
      if (news.item === item) setLot((now) => (news.lot === now.lot && news.version > now.version ? { ...now, open: false, version: news.version, winner: news.winner, claimUntil: news.claimUntil } : now));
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

  return { lot, people };
}

/** Every item's latest sale and the last results, kept up to date. Times are already in this computer's clock. */
export function useBoard(first: LotSummary[], firstSold: Sale[] = []) {
  const { socket, connected, me, offset } = useSaleroom();
  const [lots, setLots] = useState(first);
  const [sold, setSold] = useState(firstSold);
  const [mine, setMine] = useState<number[]>([]); // lots you have bid on
  const [claims, setClaims] = useState<Claim[]>([]); // won as a guest, and not signed in for yet
  const [people, setPeople] = useState<Record<string, number>>({}); // in each lot's room
  const [reads, setReads] = useState(0); // goes up each time the server sent everything again
  const paddle = useRef(me?.paddle);
  paddle.current = me?.paddle;

  useEffect(() => {
    if (!socket || !connected) return;
    const changed: ServerEvents["board:lot"] = (news) => {
      setLots((all) => (all.some((lot) => lot.item === news.item) ? all : [...all, news]).map((lot) => (lot.item === news.item && (news.lot > lot.lot || (news.lot === lot.lot && news.version > lot.version)) ? news : lot)));
      if (news.leader && news.leader === paddle.current) setMine((all) => (all.includes(news.lot) ? all : [...all, news.lot]));
    };
    const changedAll: ServerEvents["board:all"] = (all) => setLots(all);
    const claimed: ServerEvents["you:claims"] = (all) => setClaims(all);
    const finished: ServerEvents["board:sold"] = (sale) => setSold((all) => [sale, ...all.filter((s) => s.lot !== sale.lot)].slice(0, 6));
    const moved: ServerEvents["board:people"] = ({ item, count }) => setPeople((all) => ({ ...all, [item]: count }));
    socket.on("board:all", changedAll).on("you:claims", claimed).on("board:people", moved).on("board:lot", changed).on("board:sold", finished);
    socket.emit("board:join", {}, (reply) => {
      if (!reply.ok) return;
      setLots(reply.lots);
      setSold(reply.sold);
      setMine(reply.mine);
      setClaims(reply.claims);
      setPeople(reply.people);
      setReads((n) => n + 1);
    });
    return () => {
      socket.off("board:all", changedAll).off("you:claims", claimed).off("board:people", moved).off("board:lot", changed).off("board:sold", finished);
    };
  }, [socket, connected]);

  const here = useMemo(() => lots.map((lot) => ({ ...lot, endsAt: lot.endsAt - offset })), [lots, offset]);
  const due = useMemo(() => claims.map((claim) => ({ ...claim, until: claim.until - offset })), [claims, offset]);
  return { lots: here, sold, mine, claims: due, people, reads };
}
