"use client";

import { ArrowRightIcon, SquaresFourIcon } from "@phosphor-icons/react";
import { AnimatePresence, MotionConfig } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import button from "../components/button.module.css";
import { ClosingBoard } from "../components/ClosingBoard.tsx";
import { Header } from "../components/Header.tsx";
import { JustSold } from "../components/JustSold.tsx";
import { kinds } from "../components/kinds.ts";
import { LotCard } from "../components/LotCard.tsx";
import page from "../components/page.module.css";
import { useSaleroom } from "../components/Saleroom.tsx";
import { Stage } from "../components/Stage.tsx";
import { TwoBids } from "../components/TwoBids.tsx";
import { useBid } from "../components/useBid.tsx";
import { useBoard } from "../components/useLot.ts";
import { useSale } from "../components/useSale.ts";
import { WatchTray } from "../components/WatchTray.tsx";
import type { Kind, LotState, LotSummary, Sale } from "../lib/messages.ts";
import { Footer } from "./Footer.tsx";
import styles from "./home.module.css";
import { HomeNav } from "./HomeNav.tsx";

const REST = 6000; // how long a finished lot stays on the block, in ms
const WATCHED = "watching";

type BlockProps = { first: LotState; next: string | undefined; bidding: ReturnType<typeof useBid>; onNext: (lot: LotState) => void };

/** The lot on the block. It stays until it closes, even if its close moves, and then the next one comes up. */
function Block({ first, next, bidding, onNext }: BlockProps) {
  const { socket } = useSaleroom();
  const sale = useSale(first, bidding);
  const { open, item } = sale.lot;

  useEffect(() => {
    if (open || !next) return;
    const timer = setTimeout(() => {
      socket?.emit("lot:join", { item: next }, (reply) => {
        if (reply.ok) onNext(reply.state);
      });
    }, REST);
    return () => clearTimeout(timer);
  }, [open, next, socket]);

  return (
    <Stage
      sale={sale}
      after="The next lot comes up in a moment."
      talk={`/lots/${item}#talk`}
      more={
        <Link href={`/lots/${item}`} className={styles.enter}>
          Go to this lot
          <ArrowRightIcon size={18} weight="bold" aria-hidden />
        </Link>
      }
    />
  );
}

export function Home({ block: firstBlock, lots: firstLots, sold: firstSold }: { block: LotState; lots: LotSummary[]; sold: Sale[] }) {
  const { connected, me } = useSaleroom();
  const bidding = useBid();
  const { lots, sold, mine, people, reads } = useBoard(firstLots, firstSold);
  const [block, setBlock] = useState(firstBlock);
  const [filter, setFilter] = useState<Kind>();
  const [watching, setWatching] = useState<string[]>([]);
  const [dragging, setDragging] = useState(false);
  const tray = useRef<HTMLElement>(null);

  useEffect(() => {
    try {
      const kept: unknown = JSON.parse(localStorage.getItem(WATCHED) ?? "[]");
      if (Array.isArray(kept)) setWatching(kept.filter((item) => firstLots.some((lot) => lot.item === item)));
    } catch {} // nothing kept, or storage is off
  }, []);

  function watch(items: string[]) {
    setWatching(items);
    try {
      localStorage.setItem(WATCHED, JSON.stringify(items));
    } catch {}
  }

  const toggleWatch = (item: string) => watch(watching.includes(item) ? watching.filter((w) => w !== item) : [...watching, item]);

  function dropped(item: string, isDragging: boolean, e: PointerEvent) {
    setDragging(isDragging);
    if (isDragging || watching.includes(item)) return;
    const box = tray.current!.getBoundingClientRect();
    const near = 40;
    if (e.clientX > box.left - near && e.clientX < box.right + near && e.clientY > box.top - near) watch([...watching, item]);
  }

  const next = lots.filter((lot) => lot.open && lot.item !== block.item).sort((a, b) => a.endsAt - b.endsAt)[0]?.item;
  const others = lots.filter((lot) => lot.item !== block.item);
  // One tall card first and one wide card last make six lots fill the rows exactly.
  const tall = ["lantern", "bronze-lamp"].find((item) => item !== block.item);
  const wide = ["car", "radio"].find((item) => item !== block.item);
  const place = (lot: LotSummary) => (lot.item === tall ? 0 : lot.item === wide ? 2 : 1);
  const cards = others.filter((lot) => !filter || lot.kind === filter).sort((a, b) => place(a) - place(b));

  return (
    <MotionConfig reducedMotion="user">
      <Header>
        <HomeNav live={lots.filter((lot) => lot.open).length} />
      </Header>

      <main className={page.main}>
        <Block key={block.item} first={block} next={next} bidding={bidding} onNext={setBlock} />

        <section id="room">
          <h2>In the room now</h2>
          <p>Move across an object to turn it. Drag its picture to the tray at the bottom, or double-click it, to watch it.</p>
          <div className={styles.filters} role="group" aria-label="Kind of object">
            <button type="button" className={button.button} aria-pressed={!filter} onClick={() => setFilter(undefined)}>
              <SquaresFourIcon size={20} weight="fill" aria-hidden />
              Everything
            </button>
            {(Object.keys(kinds) as Kind[])
              .filter((kind) => kind === filter || others.some((lot) => lot.kind === kind))
              .map((kind) => {
                const { name, icon: Icon } = kinds[kind];
                return (
                  <button key={kind} type="button" className={button.button} style={{ ["--paper" as string]: `var(--${kind})` }} aria-pressed={filter === kind} onClick={() => setFilter(filter === kind ? undefined : kind)}>
                    <Icon size={20} weight="fill" aria-hidden />
                    {name}
                  </button>
                );
              })}
          </div>
          <div className={styles.lots}>
            <AnimatePresence mode="popLayout" initial={false}>
              {cards.map((lot) => (
                <LotCard
                  key={lot.item}
                  lot={lot}
                  place={reads && !connected ? "offline" : me && lot.leader === me.paddle ? "leading" : mine.includes(lot.lot) ? "outbid" : undefined}
                  shape={filter ? undefined : lot.item === tall ? "tall" : lot.item === wide ? "wide" : undefined}
                  people={people[lot.item] ?? 0}
                  watched={watching.includes(lot.item)}
                  waiting={bidding.waiting === lot.lot}
                  problem={bidding.problemWith(lot.lot)}
                  onWatch={() => toggleWatch(lot.item)}
                  onBid={() => bidding.bid(lot.lot, lot.nextCents)}
                  onDrag={(isDragging, e) => dropped(lot.item, isDragging, e)}
                />
              ))}
            </AnimatePresence>
          </div>
        </section>

        <section id="board">
          <h2>Closing board</h2>
          <p>Point at a row to see the object, or click it to go in.</p>
          <ClosingBoard lots={lots} watching={watching} onWatch={toggleWatch} />
        </section>

        <section id="instant">
          <h2>Two bids, one instant</h2>
          <p>An example lot stands at $300 with less than a second to go. Drag the two paddles to choose when each bid reaches the server, and let go to see what it decides.</p>
          <TwoBids me={me?.paddle} />
        </section>

        <section id="sold">
          <h2>Just sold</h2>
          <p>Pick a sale, then move along its line to go through the bids. Double-click the line to play it back.</p>
          <JustSold sold={sold} me={me?.paddle} />
        </section>

        <Footer lots={lots} reads={reads} />
      </main>

      <WatchTray ref={tray} lots={watching.flatMap((item) => lots.find((lot) => lot.item === item) ?? [])} dragging={dragging} onOrder={watch} onRemove={toggleWatch} />
      {bidding.dialog}
    </MotionConfig>
  );
}
