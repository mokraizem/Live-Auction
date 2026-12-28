"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import button from "../components/button.module.css";
import styles from "./home.module.css";

const places = [
  ["#room", "In the room"],
  ["#board", "Closing board"],
  ["#instant", "Two bids"],
  ["#sold", "Just sold"],
] as const;

export function HomeNav({ live }: { live: number }) {
  const [pointed, setPointed] = useState<string>();
  return (
    <>
      <nav className={styles.nav} aria-label="On this page" onPointerLeave={() => setPointed(undefined)}>
        {places.map(([href, name]) => (
          <a key={href} href={href} onPointerEnter={() => setPointed(href)}>
            {pointed === href && <motion.span layoutId="pointed" className={styles.under} transition={{ type: "spring", stiffness: 500, damping: 40 }} />}
            <span>{name}</span>
          </a>
        ))}
      </nav>
      <Link href="/results" className={button.button}>
        Results
      </Link>
      <span className={styles.live}>{live} live</span>
    </>
  );
}
