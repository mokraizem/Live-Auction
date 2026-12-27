"use client";

import { EyeIcon, GavelIcon, HandPalmIcon, WrenchIcon } from "@phosphor-icons/react";
import { motion, useDragControls } from "motion/react";
import type { Ref } from "react";
import { formatCents } from "../lib/money.ts";
import button from "./button.module.css";
import { Clock, useSecondsLeft } from "./Clock.tsx";
import { kinds } from "./kinds.ts";
import styles from "./LotCard.module.css";
import { ME, nextBid, top, type Lot } from "./lots.ts";
import { PriceRoll } from "./PriceRoll.tsx";
import { Status, type LotStatus } from "./Status.tsx";
import { TurnOnHover } from "./TurnOnHover.tsx";

export function statusOf(lot: Lot, left: number | undefined): LotStatus {
  if (left === 0) return "sold";
  if (top(lot).paddle === ME) return "leading";
  if (lot.bids.some((b) => b.paddle === ME)) return "outbid";
  return left !== undefined && left <= 60 ? "closing" : "open";
}

const zooms = { tall: 2.4, wide: 0.72 };

type Props = {
  ref?: Ref<HTMLElement>; // AnimatePresence measures the card through it
  lot: Lot;
  shape?: "tall" | "wide" | undefined;
  watched: boolean;
  onWatch: () => void;
  onBid: () => void;
  onDrag: (dragging: boolean, e: PointerEvent) => void;
};

export function LotCard({ ref, lot, shape, watched, onWatch, onBid, onDrag }: Props) {
  const drag = useDragControls();
  const status = statusOf(lot, useSecondsLeft(lot.endsAt));
  const { name, icon: Kind } = kinds[lot.kind];

  return (
    <motion.article
      ref={ref}
      id={lot.id}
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
        <TurnOnHover slug={lot.id} alt={lot.title} sizes="(min-width: 640px) 50vw, 100vw" zoom={shape ? zooms[shape] : 1} />
      </div>

      <div className={styles.text}>
        <h3>{lot.title}</h3>
        <p className={styles.fact}>
          <WrenchIcon size={18} aria-hidden />
          {lot.condition}
        </p>
        <Status status={status} />
        <div className={styles.numbers}>
          <PriceRoll cents={top(lot).cents} />
          <span className={styles.count}>
            <GavelIcon size={18} aria-hidden />
            {lot.bids.length} bids
          </span>
          <Clock endsAt={lot.endsAt} />
        </div>
        <div className={styles.actions}>
          <button type="button" className={button.button} disabled={status === "leading" || status === "sold"} onClick={onBid} aria-label={`Bid ${formatCents(nextBid(lot))} on ${lot.title}`}>
            <HandPalmIcon size={20} weight="fill" aria-hidden />
            Bid {formatCents(nextBid(lot))}
          </button>
          <button type="button" className={`${button.button} ${button.round}`} aria-pressed={watched} aria-label={`Watch ${lot.title}`} title="Watch" onClick={onWatch}>
            <EyeIcon size={22} weight={watched ? "fill" : "regular"} aria-hidden />
          </button>
        </div>
      </div>
    </motion.article>
  );
}
