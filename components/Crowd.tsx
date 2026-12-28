"use client";

import { AnimatePresence, motion } from "motion/react";
import type { Bidder } from "../lib/messages.ts";
import styles from "./Crowd.module.css";
import type { Said } from "./Stage.tsx";

type Props = {
  bidders: Bidder[];
  leader: number | undefined;
  highlighted: number | undefined;
  onHighlight: (paddle: number | undefined) => void;
  onPick: (paddle: number) => void; // a click
  said?: Said;
};

/** The room, seen from behind: whoever holds the top bid has their paddle up. */
export function Crowd({ bidders, leader, highlighted, onHighlight, onPick, said }: Props) {
  return (
    <ul className={styles.crowd} aria-label="Bidders in the room">
      {bidders.map(({ paddle, name }, i) => (
        <li key={paddle}>
          <motion.button
            type="button"
            className={styles.paddle}
            aria-label={`${name}, paddle ${paddle}`}
            initial={false}
            animate={{ y: leader === paddle ? -70 : highlighted === paddle ? -24 : (i % 3) * 9, rotate: leader === paddle ? 0 : ((i * 5) % 7) - 3 }}
            transition={{ type: "spring", stiffness: 420, damping: 22 }}
            onPointerEnter={(e) => e.pointerType === "mouse" && onHighlight(paddle)}
            onPointerLeave={() => onHighlight(undefined)}
            onFocus={() => onHighlight(paddle)}
            onBlur={() => onHighlight(undefined)}
            onClick={() => onPick(paddle)}
          >
            {paddle}
            <AnimatePresence>
              {(said?.paddle === paddle || highlighted === paddle) && (
                <motion.span initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className={`${styles.name} ${said?.paddle === paddle ? styles.said : ""}`}>
                  {said?.paddle === paddle ? said.text : name}
                </motion.span>
              )}
            </AnimatePresence>
          </motion.button>
        </li>
      ))}
    </ul>
  );
}
