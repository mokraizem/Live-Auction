"use client";

import { animate } from "animejs/animation";
import { useEffect, useRef } from "react";
import styles from "./BidPanel.module.css";

/** Comes down on the panel the moment a lot closes. */
export function Stamp({ text, yours }: { text: string; yours: boolean }) {
  const stamp = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // On top of the slant it has in the style sheet.
    const hit = animate(stamp.current!, { scale: [2.2, 1], rotate: ["-12deg", "0deg"], opacity: [0, 1], duration: 380, ease: "outBack(1.6)" });
    return () => {
      hit.revert();
    };
  }, []);

  return (
    <p ref={stamp} className={`${styles.stamp} ${yours ? styles.yours : ""}`}>
      {text}
    </p>
  );
}
