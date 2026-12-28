"use client";

import { ArrowClockwiseIcon, FireIcon, HandGrabbingIcon, SquaresFourIcon } from "@phosphor-icons/react";
import { AnimatePresence, MotionConfig } from "motion/react";
import { useEffect, useRef, useState } from "react";
import button from "../../components/button.module.css";
import { BidPanel } from "../../components/BidPanel.tsx";
import { ClosingBoard } from "../../components/ClosingBoard.tsx";
import { useSecondsLeft } from "../../components/Clock.tsx";
import { Crowd } from "../../components/Crowd.tsx";
import { kinds, type Kind } from "../../components/kinds.ts";
import { LotCard, statusOf } from "../../components/LotCard.tsx";
import { ME, nextBid, top, withBid, type Bid } from "../../components/lots.ts";
import { objects } from "../../components/objects.ts";
import { ObjectViewer } from "../../components/ObjectViewer.tsx";
import page from "../../components/page.module.css";
import { WatchTray } from "../../components/WatchTray.tsx";
import { bidders, limits, lots as start, runs } from "./data.ts";
import styles from "./design.module.css";

const REPLY = 2200; // how long a demo bidder thinks, in ms
const shapes: Record<string, "tall" | "wide"> = { lantern: "tall", car: "wide" };

const nameOf = (paddle: number) => `${bidders.find((b) => b.paddle === paddle)?.name}, demo`;

export function Saleroom() {
  const [lots, setLots] = useState(start);
  const { parts } = objects.camera!;
  const [part, setPart] = useState<number>();
  const [bidder, setBidder] = useState<number>();
  const [filter, setFilter] = useState<Kind>();
  const [watching, setWatching] = useState<string[]>(["radio"]);
  const [dragging, setDragging] = useState(false);
  const [war, setWar] = useState(0); // demo bids still to come
  const tray = useRef<HTMLElement>(null);

  const camera = lots[0]!;
  const left = useSecondsLeft(camera.endsAt);
  const closed = left === 0;

  const openRoom = () => setLots(start.map((lot) => ({ ...lot, endsAt: Date.now() + runs[lot.id]! * 1000 })));
  useEffect(openRoom, []);

  const bid = (id: string, next: Bid) => setLots((all) => all.map((lot) => (lot.id === id ? withBid(lot, next, Date.now()) : lot)));

  // When you take the lead, a demo bidder answers until the price passes their limit.
  const leading = lots.filter((lot) => top(lot).paddle === ME && lot.bids.length > start.find((s) => s.id === lot.id)!.bids.length);
  const answerTo = leading.find((lot) => nextBid(lot) <= limits[lot.id]!);
  const answerKey = answerTo && `${answerTo.id} ${answerTo.bids.length}`;
  useEffect(() => {
    if (!answerTo) return;
    const { paddle } = bidders[answerTo.bids.length % bidders.length]!;
    const timer = setTimeout(() => bid(answerTo.id, { paddle, cents: nextBid(answerTo) }), REPLY);
    return () => clearTimeout(timer);
  }, [answerKey]);

  useEffect(() => {
    if (!war) return;
    const timer = setTimeout(() => {
      const others = bidders.filter((b) => b.paddle !== top(camera).paddle);
      bid(camera.id, { paddle: others[(war * 3) % others.length]!.paddle, cents: nextBid(camera) });
      setWar(war - 1);
    }, 650);
    return () => clearTimeout(timer);
  }, [war]);

  const toggleWatch = (id: string) => setWatching((all) => (all.includes(id) ? all.filter((w) => w !== id) : [...all, id]));

  function dropped(id: string, isDragging: boolean, e: PointerEvent) {
    setDragging(isDragging);
    if (isDragging) return;
    const box = tray.current!.getBoundingClientRect();
    const near = 40;
    if (e.clientX > box.left - near && e.clientX < box.right + near && e.clientY > box.top - near) {
      setWatching((all) => (all.includes(id) ? all : [...all, id]));
    }
  }

  function goTo(id: string) {
    setFilter(undefined);
    requestAnimationFrame(() => {
      const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
      document.getElementById(id)?.scrollIntoView({ block: "center", behavior: still ? "auto" : "smooth" });
    });
  }

  const cards = lots.slice(1).filter((lot) => !filter || lot.kind === filter);

  return (
    <MotionConfig reducedMotion="user">
      <section id="camera" className={`paper ${page.stage}`} style={{ ["--paper" as string]: "var(--camera)" }} aria-labelledby="block">
        <div className={page.block}>
          <div className={page.title}>
            <h1 id="block">{camera.title}</h1>
            <p>{camera.made}</p>
            <p className={page.note} aria-live="polite">
              {part === undefined ? (
                <>
                  <HandGrabbingIcon size={20} weight="fill" aria-hidden /> Drag to turn it, double-click to look closer
                </>
              ) : (
                <>
                  <strong>{parts[part]!.name}</strong> {parts[part]!.note}
                </>
              )}
            </p>
          </div>
          <ObjectViewer item="camera" alt={camera.title} active={part} onActive={setPart} />
          <Crowd bidders={bidders.map((b) => ({ ...b, name: `${b.name}, demo` }))} leader={top(camera).paddle} highlighted={bidder} onHighlight={setBidder} onPick={(paddle) => bid(camera.id, { paddle, cents: nextBid(camera) })} />
        </div>
        <BidPanel
          lot={{
            cents: top(camera).cents,
            nextCents: nextBid(camera),
            stepCents: camera.stepCents,
            bids: camera.bids.map((b) => ({ ...b, name: nameOf(b.paddle) })).reverse(),
          }}
          status={statusOf(camera, left)}
          endsAt={camera.endsAt}
          me={ME}
          highlighted={bidder}
          onHighlight={setBidder}
          onBid={(cents) => bid(camera.id, { paddle: ME, cents })}
        >
          <button type="button" className={button.button} onClick={openRoom}>
            <ArrowClockwiseIcon size={20} weight="bold" aria-hidden />
            Start the sale again
          </button>
        </BidPanel>
      </section>

      <div className={styles.controls}>
        <button type="button" className={button.button} disabled={war > 0 || closed} onClick={() => setWar(6)}>
          <FireIcon size={20} weight="fill" aria-hidden />
          Start a bidding war
        </button>
        <button type="button" className={button.button} onClick={openRoom}>
          <ArrowClockwiseIcon size={20} weight="bold" aria-hidden />
          Start the sale again
        </button>
        <p>Demo bidders, play money. Click a white paddle to make that bidder bid.</p>
      </div>

      <section>
        <h2>In the room now</h2>
        <p>Move across an object to turn it. Drag its picture to the tray at the bottom, or double-click it, to watch it.</p>
        <div className={styles.filters} role="group" aria-label="Kind of object">
          <button type="button" className={button.button} aria-pressed={!filter} onClick={() => setFilter(undefined)}>
            <SquaresFourIcon size={20} weight="fill" aria-hidden />
            Everything
          </button>
          {(Object.keys(kinds) as Kind[])
            .filter((kind) => lots.slice(1).some((lot) => lot.kind === kind))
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
                key={lot.id}
                lot={lot}
                shape={filter ? undefined : shapes[lot.id]}
                watched={watching.includes(lot.id)}
                onWatch={() => toggleWatch(lot.id)}
                onBid={() => bid(lot.id, { paddle: ME, cents: nextBid(lot) })}
                onDrag={(isDragging, e) => dropped(lot.id, isDragging, e)}
              />
            ))}
          </AnimatePresence>
        </div>
      </section>

      <section>
        <h2>Closing board</h2>
        <p>Point at a row to see the object. Click a title to go to it.</p>
        <ClosingBoard lots={lots} watching={watching} onWatch={toggleWatch} onOpen={goTo} />
      </section>

      <WatchTray ref={tray} lots={watching.map((id) => lots.find((lot) => lot.id === id)!)} dragging={dragging} onOrder={setWatching} onRemove={toggleWatch} onOpen={goTo} />
    </MotionConfig>
  );
}
