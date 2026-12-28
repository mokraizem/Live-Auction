"use client";

import { ArrowRightIcon } from "@phosphor-icons/react";
import { AnimatePresence } from "motion/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ClosingBoard } from "../components/ClosingBoard.tsx";
import { Header } from "../components/Header.tsx";
import { JustSold } from "../components/JustSold.tsx";
import { KindFilter } from "../components/KindFilter.tsx";
import { LotCard } from "../components/LotCard.tsx";
import page from "../components/page.module.css";
import { useSaleroom } from "../components/Saleroom.tsx";
import { useSite } from "../components/Site.tsx";
import { Stage } from "../components/Stage.tsx";
import { TwoBids } from "../components/TwoBids.tsx";
import { useBid } from "../components/useBid.tsx";
import { useSale } from "../components/useSale.ts";
import type { Kind, LotState, LotSummary } from "../lib/messages.ts";
import { Footer } from "./Footer.tsx";
import styles from "./home.module.css";
import { HomeNav } from "./HomeNav.tsx";

const REST = 6000; // how long a finished lot stays on the block, in ms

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

export function Home({ block: firstBlock }: { block: LotState }) {
  const { connected, me } = useSaleroom();
  const bidding = useBid();
  const { lots, sold, mine, people, reads, watching, toggleWatch, dragged } = useSite();
  const [block, setBlock] = useState(firstBlock);
  const [filter, setFilter] = useState<Kind>();

  const next = lots.filter((lot) => lot.open && lot.item !== block.item).sort((a, b) => a.endsAt - b.endsAt)[0]?.item;
  const others = lots.filter((lot) => lot.item !== block.item);
  // One tall card first and one wide card last make six lots fill the rows exactly.
  const tall = ["lantern", "bronze-lamp"].find((item) => item !== block.item);
  const wide = ["car", "radio"].find((item) => item !== block.item);
  const place = (lot: LotSummary) => (lot.item === tall ? 0 : lot.item === wide ? 2 : 1);
  const cards = others.filter((lot) => !filter || lot.kind === filter).sort((a, b) => place(a) - place(b));

  return (
    <>
      <Header>
        <HomeNav live={lots.filter((lot) => lot.open).length} />
      </Header>

      <main className={page.main}>
        <Block key={block.item} first={block} next={next} bidding={bidding} onNext={setBlock} />

        <section id="room">
          <h2>In the room now</h2>
          <p>
            <span className="mouse">Move across an object to turn it. Drag its picture to the tray at the bottom, or double-click it, to watch it.</span>
            <span className="touch">Slide across an object to turn it. Tap the eye to watch it.</span>
          </p>
          <KindFilter kinds={others.map((lot) => lot.kind)} filter={filter} onFilter={setFilter} />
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
                  onDrag={(isDragging, e) => dragged(lot.item, isDragging, e)}
                />
              ))}
            </AnimatePresence>
          </div>
        </section>

        <section id="board">
          <h2>Closing board</h2>
          <p>
            <span className="mouse">Point at a row to see the object, or click it to go in.</span>
            <span className="touch">Tap a row to go in, or the eye to watch it.</span>
          </p>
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
          <Link href="/results" className={styles.enter}>
            All results
            <ArrowRightIcon size={18} weight="bold" aria-hidden />
          </Link>
        </section>

        <Footer lots={lots} reads={reads} />
      </main>

      {bidding.dialog}
    </>
  );
}
