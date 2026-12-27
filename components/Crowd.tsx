"use client";

import { AnimatePresence, motion } from "motion/react";
import styles from "./Crowd.module.css";

export type Bidder = { paddle: number; name: string };

type Props = {
  bidders: Bidder[];
  leader: number;
  highlighted: number | undefined;
  onHighlight: (paddle: number | undefined) => void;
  onBid: (paddle: number) => void;
};

/** The room, seen from behind: whoever holds the top bid has their paddle up. */
export function Crowd({ bidders, leader, highlighted, onHighlight, onBid }: Props) {
  return (
    <ul className={styles.crowd} aria-label="Demo bidders in the room">
      {bidders.map(({ paddle, name }, i) => (
        <li key={paddle}>
          <motion.button
            type="button"
            className={styles.paddle}
            aria-label={`Have ${name}, paddle ${paddle}, bid`}
            initial={false}
            animate={{ y: leader === paddle ? -70 : highlighted === paddle ? -24 : (i % 3) * 9, rotate: leader === paddle ? 0 : ((i * 5) % 7) - 3 }}
            transition={{ type: "spring", stiffness: 420, damping: 22 }}
            onPointerEnter={(e) => e.pointerType === "mouse" && onHighlight(paddle)}
            onPointerLeave={() => onHighlight(undefined)}
            onFocus={() => onHighlight(paddle)}
            onBlur={() => onHighlight(undefined)}
            onClick={() => onBid(paddle)}
          >
            {paddle}
            <AnimatePresence>
              {highlighted === paddle && (
                <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className={styles.name}>
                  {name}, demo
                </motion.span>
              )}
            </AnimatePresence>
          </motion.button>
        </li>
      ))}
    </ul>
  );
}
