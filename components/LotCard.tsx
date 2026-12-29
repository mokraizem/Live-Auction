"use client";

import { ChatCircleDotsIcon, EyeIcon, GavelIcon, HandPalmIcon, WrenchIcon } from "@phosphor-icons/react";
import { motion, useDragControls } from "motion/react";
import Link from "next/link";
import type { Ref } from "react";
import type { LotSummary } from "../lib/messages.ts";
import { formatCents } from "../lib/money.ts";
import button from "./button.module.css";
import { Clock, useSecondsLeft } from "./Clock.tsx";
import { kinds } from "./kinds.ts";
import styles from "./LotCard.module.css";
import { PriceRoll } from "./PriceRoll.tsx";
import { useSaleroom } from "./Saleroom.tsx";
import { Status, type LotStatus } from "./Status.tsx";
import { TurnOnHover } from "./TurnOnHover.tsx";

const zooms = { tall: 2.4, wide: 0.72 };

type Props = {
  ref?: Ref<HTMLElement>; // AnimatePresence measures the card through it
  lot: LotSummary;
  place: "leading" | "outbid" | "offline" | undefined; // yours, if you bid on it
  shape?: "tall" | "wide" | undefined;
  people: number; // in its room now
  watched: boolean;
  waiting: boolean; // a bid is on its way
  problem: string | undefined;
  onWatch: () => void;
  onBid: () => void;
  onDrag: (dragging: boolean, e: PointerEvent) => void;
};

export function LotCard({ ref, lot, place, shape, people, watched, waiting, problem, onWatch, onBid, onDrag }: Props) {
  const { account } = useSaleroom();
  const drag = useDragControls();
  const left = useSecondsLeft(lot.endsAt);
  const status: LotStatus = !lot.open ? lot.claimUntil ? "claim" : (lot.leader ? "sold" : "unsold") : (place ?? (left !== undefined && left <= 60 ? "closing" : "open"));
  const { name, icon: Kind } = kinds[lot.kind];

  return (
    <motion.article
      ref={ref}
      layout="position"
      className={`${styles.card} ${shape ? styles[shape] : ""}`}
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.96 }}
      drag
      dragControls={drag}
      dragListener={false}
      dragSnapToOrigin
      dragMomentum={false}
      whileDrag={{ scale: 0.5, zIndex: 14 }}
      onDragStart={(e) => onDrag(true, e as PointerEvent)}
      onDragEnd={(e) => onDrag(false, e as PointerEvent)}
    >
      <div
        className={`paper ${styles.photo}`}
        style={{ ["--paper" as string]: `var(--${lot.kind})` }}
        // Mouse only: on a touch screen this gesture is scrolling.
        onPointerDown={(e) => {
          if (e.pointerType !== "mouse") return;
          // Shrink around the cursor, so the lifted card stays under it.
          const card = e.currentTarget.parentElement!;
          const box = card.getBoundingClientRect();
          card.style.transformOrigin = `${e.clientX - box.left}px ${e.clientY - box.top}px`;
          drag.start(e);
        }}
        onDoubleClick={onWatch}
      >
        <span className={styles.kind}>
          <Kind size={20} weight="fill" aria-hidden />
          {name}
        </span>
        <TurnOnHover src={lot.picture} alt="" sizes={`(min-width: 1024px) ${shape ? 50 : 25}vw, (min-width: 640px) 50vw, 100vw`} zoom={shape ? zooms[shape] : 1} />
      </div>

      <div className={styles.text}>
        <h3>
          <Link href={`/lots/${lot.item}`}>{lot.title}</Link>
        </h3>
        <p className={styles.fact}>
          <WrenchIcon size={18} aria-hidden />
          {lot.condition}
        </p>
        <Status status={status} />
        <div className={styles.numbers}>
          <PriceRoll cents={lot.cents} />
          <span className={styles.count}>
            <GavelIcon size={18} aria-hidden />
            {lot.bids === 1 ? "1 bid" : `${lot.bids} bids`}
          </span>
          <Clock endsAt={lot.endsAt} closed={!lot.open} />
        </div>
        {problem && (
          <p className={styles.problem} role="alert">
            {problem}
          </p>
        )}
        <div className={styles.actions}>
          {account?.admin ? (
            <Link href="/admin/lots" className={button.button} aria-label={`Look after ${lot.title}`}>
              <GavelIcon size={20} weight="fill" aria-hidden />
              Manage
            </Link>
          ) : <button
            type="button"
            className={button.button}
            disabled={!lot.open || waiting || place === "leading" || place === "offline"}
            onClick={onBid}
            aria-label={`Bid ${formatCents(lot.nextCents)} on ${lot.title}`}
          >
            <HandPalmIcon size={20} weight="fill" aria-hidden />
            Bid {formatCents(lot.nextCents)}
          </button>}
          <Link href={`/lots/${lot.item}#talk`} className={`${button.button} ${styles.people}`} aria-label={`${people} in the room for ${lot.title}. Open the chat`} title="Who is here, and the chat">
            <ChatCircleDotsIcon size={22} weight="fill" aria-hidden />
            {people}
          </Link>
          <button type="button" className={`${button.button} ${button.round}`} aria-pressed={watched} aria-label={`Watch ${lot.title}`} title="Watch" onClick={onWatch}>
            <EyeIcon size={22} weight={watched ? "fill" : "regular"} aria-hidden />
          </button>
        </div>
      </div>
    </motion.article>
  );
}
