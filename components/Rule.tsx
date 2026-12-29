"use client";

import { ClockCountdownIcon } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { useState } from "react";
import { formatCents } from "../lib/money.ts";
import styles from "./Rule.module.css";

type Step = { paddle: number | "You"; cents: number };
const example: Step[] = [
  { paddle: "You", cents: 32_000 },
  { paddle: 12, cents: 31_000 },
  { paddle: 88, cents: 29_000 },
];

const says = [
  "You bid the most, so you win. You have 5 minutes to sign in or register, and then it is yours.",
  "You did not sign in. The lot goes to the next highest bidder, who pays their own bid of $310.",
  "Paddle 12 was a guest too and also let 5 minutes pass, so it goes on down the line. Someone with an account gets it at once.",
];

/** What happens when a guest wins. Point at a paddle, or click it, to see its turn. */
export function Rule() {
  const [turn, setTurn] = useState(0);
  return (
    <div className={styles.rule}>
      <ol>
        {example.map(({ paddle, cents }, i) => (
          <li key={paddle}>
            <button type="button" aria-pressed={turn === i} onClick={() => setTurn(i)} onPointerEnter={(e) => e.pointerType === "mouse" && setTurn(i)}>
              <motion.span className={`${styles.paddle} ${paddle === "You" ? styles.you : ""}`} animate={{ y: turn === i ? -10 : 0, opacity: turn > i ? 0.4 : 1 }} transition={{ type: "spring", stiffness: 420, damping: 24 }}>
                {paddle}
              </motion.span>
              <strong>{formatCents(cents)}</strong>
              <small>
                <ClockCountdownIcon size={16} weight="fill" aria-hidden />
                5 minutes
              </small>
            </button>
          </li>
        ))}
      </ol>
      <p aria-live="polite">{says[turn]}</p>
    </div>
  );
}
