"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import styles from "./home.module.css";

const places = [
  ["#room", "In the room"],
  ["#board", "Closing board"],
  ["#instant", "Two bids"],
  ["#sold", "Just sold"],
  ["/results", "Results"],
] as const;

export function HomeNav({ live }: { live: number }) {
  const [pointed, setPointed] = useState<string>();
  return (
    <>
      <nav className={styles.nav} aria-label="Main" onPointerLeave={() => setPointed(undefined)}>
        {places.map(([href, name]) => {
          const To = href === "/results" ? Link : "a"; // Lenis scrolls to a place on this page, and Link would jump there first
          return (
            <To key={href} href={href} onPointerEnter={() => setPointed(href)}>
              {pointed === href && <motion.span layoutId="pointed" className={styles.under} transition={{ type: "spring", stiffness: 500, damping: 40 }} />}
              <span>{name}</span>
            </To>
          );
        })}
      </nav>
      <span className={styles.live}>{live} live</span>
    </>
  );
}
