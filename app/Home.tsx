"use client";

import { ArrowRightIcon } from "@phosphor-icons/react";
import { AnimatePresence } from "motion/react";
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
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
import { isStill, useScroll, type Scroll } from "../components/useScroll.ts";
import type { Kind, LotState, LotSummary } from "../lib/messages.ts";
import { BlockChip } from "./BlockChip.tsx";
import { Footer } from "./Footer.tsx";
import styles from "./home.module.css";
import { HomeNav } from "./HomeNav.tsx";

const REST = 6000; // how long a finished lot stays on the block, in ms

type BlockProps = { first: LotState; next: string | undefined; bidding: ReturnType<typeof useBid>; scroll: Scroll | undefined; chip: RefObject<HTMLAnchorElement | null>; onNext: (lot: LotState) => void };

/** The lot on the block. It stays until it closes, even if its close moves, and then the next one comes up. */
function Block({ first, next, bidding, scroll, chip, onNext }: BlockProps) {
  const { socket } = useSaleroom();
  const sale = useSale(first, bidding);
  const { open, item } = sale.lot;
  const block = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open || !next) return;
    const timer = setTimeout(() => {
      socket?.emit("lot:join", { item: next }, (reply) => {
        if (reply.ok) onNext(reply.state);
      });
    }, REST);
    return () => clearTimeout(timer);
  }, [open, next, socket]);

  // As the stage scrolls away, the object shrinks into the header, where its price and clock stay in sight.
  useLayoutEffect(() => {
    if (!scroll) return;
    const { gsap, ScrollTrigger } = scroll;
    const stage = block.current!;
    const small = chip.current!;
    const scene = gsap.context(() => {
      const way = gsap.timeline({ defaults: { ease: "none" }, scrollTrigger: { trigger: stage, start: "top 84", end: "bottom 76", scrub: true, invalidateOnRefresh: true } });
      if (!isStill()) {
        const object = stage.querySelector<HTMLElement>("[data-object]")!;
        // From where each of them lies in the layout, whatever the scene has done to it so far.
        const middle = () => object.offsetLeft + object.offsetWidth / 2;
        way.to(object, {
          x: () => small.getBoundingClientRect().left + 24 - stage.getBoundingClientRect().left - middle(),
          y: () => stage.offsetHeight - object.offsetTop - object.offsetHeight / 2,
          scale: 0.12,
          duration: 1,
        }, 0);
        way.from(small, { y: 26, scale: 0.7, duration: 0.2 }, 0.8);
      }
      way.fromTo(small, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.2 }, 0.8);
    });
    ScrollTrigger.refresh();
    return () => scene.revert();
  }, [scroll]);

  return (
    <div id="block" ref={block}>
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
    </div>
  );
}

/** Every other lot as a card. The filter lives in here, so using it does not draw the rest of the page again. */
function Room({ block, bidding }: { block: string; bidding: ReturnType<typeof useBid> }) {
  const { connected, me } = useSaleroom();
  const { lots, mine, people, reads, watching, toggleWatch, dragged } = useSite();
  const [filter, setFilter] = useState<Kind>();

  const others = lots.filter((lot) => lot.item !== block);
  // Rows of four: big cards take two places each, so just enough of them leave no gap at the end. The tall one needs two full rows beside it.
  const bigs = (4 - (others.length % 4)) % 4;
  const tall = others.length > 5 && bigs ? ["lantern", "bronze-lamp"].find((item) => others.some((lot) => lot.item === item)) : undefined;
  const flat = (item: string) => (["car", "leather-sofa", "velvet-sofa", "chess", "radio"].indexOf(item) + 1) || 6;
  const wide = others
    .map((lot) => lot.item)
    .filter((item) => item !== tall)
    .sort((a, b) => flat(a) - flat(b))
    .slice(0, bigs - Number(!!tall));
  const place = (lot: LotSummary) => (lot.item === tall ? 0 : wide.includes(lot.item) ? 2 : 1);
  const cards = others.filter((lot) => !filter || lot.kind === filter).sort((a, b) => place(a) - place(b));

  return (
    <section id="room">
      <h2>
        In the room now <span className={styles.live}>{lots.filter((lot) => lot.open).length} live</span>
      </h2>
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
              shape={filter ? undefined : lot.item === tall ? "tall" : wide.includes(lot.item) ? "wide" : undefined}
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
  );
}

export function Home({ block: firstBlock }: { block: LotState }) {
  const { me } = useSaleroom();
  const bidding = useBid();
  const scroll = useScroll();
  const chip = useRef<HTMLAnchorElement>(null);
  const { lots, sold, reads, watching, toggleWatch } = useSite();
  const [block, setBlock] = useState(firstBlock);

  const next = lots.filter((lot) => lot.open && lot.item !== block.item).sort((a, b) => a.endsAt - b.endsAt)[0]?.item;
  const onBlock = lots.find((lot) => lot.item === block.item);

  return (
    <>
      <Header>
        {onBlock && <BlockChip ref={chip} lot={onBlock} />}
        <HomeNav />
      </Header>

      <main className={page.main}>
        <Block key={block.item} first={block} next={next} bidding={bidding} scroll={scroll} chip={chip} onNext={setBlock} />

        <Room block={block.item} bidding={bidding} />

        <section id="board">
          <h2>Closing board</h2>
          <p>
            <span className="mouse">Point at a row to see the object, or click it to go in.</span>
            <span className="touch">Tap a row to go in, or the eye to watch it.</span>
          </p>
          <ClosingBoard lots={lots} watching={watching} onWatch={toggleWatch} />
        </section>

        <div id="instant" className={styles.walk}>
          <section>
            <h2>Two bids, one instant</h2>
            <p>An example lot stands at $300 with less than a second to go. Pick a case, or drag the two paddles to choose when each bid reaches the server, and see what it decides.</p>
            <TwoBids me={me?.paddle} scroll={scroll} />
          </section>
        </div>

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
