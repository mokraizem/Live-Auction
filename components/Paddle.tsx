"use client";

import { HandPalmIcon } from "@phosphor-icons/react";
import { motion, useMotionValue, useMotionValueEvent, useReducedMotion, useSpring, useTransform, useVelocity } from "motion/react";
import { useState } from "react";
import { formatCents } from "../lib/money.ts";
import button from "./button.module.css";
import styles from "./Paddle.module.css";

const RAISE = 74; // how far up the paddle must go to count, in px
const REACH = 90;

type Props = { number: number | undefined; bidCents: number; disabled?: boolean; reason?: string; onBid: () => void };

export function Paddle({ number, bidCents, disabled = false, reason = "You hold the top bid", onBid }: Props) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const still = useReducedMotion();
  // It leans the way it is swung, like something held by its handle.
  const swing = useSpring(useTransform(useVelocity(x), [-900, 900], [-22, 22]), { stiffness: 260, damping: 16 });
  const [raised, setRaised] = useState(false);
  const amount = formatCents(bidCents);

  useMotionValueEvent(y, "change", (value) => setRaised(value <= -RAISE));

  return (
    <div className={styles.paddle}>
      {/* The button below does the same job for keyboards and screen readers. */}
      <div className={`${styles.area} ${raised ? styles.raised : ""}`} aria-hidden="true">
        <p className={styles.line}>
          <span>{disabled ? reason : raised ? `Let go to bid ${amount}` : "Raise your paddle past the line"}</span>
        </p>
        <motion.div
          className={styles.handle}
          style={{ x, y, rotate: still ? 0 : swing }}
          drag={!disabled}
          dragConstraints={{ top: -REACH, bottom: 0, left: -60, right: 12 }}
          dragElastic={0.05}
          dragMomentum={false}
          dragSnapToOrigin
          dragTransition={still ? { bounceStiffness: 2000, bounceDamping: 200 } : { bounceStiffness: 500, bounceDamping: 32 }}
          whileHover={disabled || still ? {} : { scale: 1.05 }}
          onDragEnd={() => {
            if (y.get() <= -RAISE) onBid();
          }}
        >
          <span className={styles.face}>{number ?? "?"}</span>
        </motion.div>
      </div>
      <button type="button" className={`${button.button} ${button.bid}`} disabled={disabled} onClick={onBid}>
        <HandPalmIcon size={20} weight="fill" aria-hidden />
        Bid {amount}
      </button>
    </div>
  );
}
