"use client";

import { animate } from "animejs/animation";
import { useEffect, useRef, useState } from "react";
import { formatCents } from "../lib/money.ts";
import styles from "./PriceRoll.module.css";

function Digit({ value }: { value: number }) {
  const column = useRef<HTMLSpanElement>(null);
  const [first] = useState(value);

  const shown = useRef(value);

  useEffect(() => {
    if (shown.current === value) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const roll = animate(column.current!, { translateY: [`${shown.current * -10}%`, `${value * -10}%`], duration: still ? 0 : 520, ease: "outExpo" });
    shown.current = value;
    return () => {
      roll.complete();
    };
  }, [value]);

  return (
    <span className={styles.digit}>
      <span ref={column} style={{ transform: `translateY(${first * -10}%)` }}>
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
          <span key={n}>{n}</span>
        ))}
      </span>
    </span>
  );
}

export function PriceRoll({ cents }: { cents: number }) {
  const text = formatCents(cents);
  return (
    <span className={styles.price}>
      <span className="hidden">{text}</span>
      <span aria-hidden="true">
        {/* Keys count from the right, so units stay units when a digit is added. */}
        {[...text].map((c, i) => (/\d/.test(c) ? <Digit key={text.length - i} value={Number(c)} /> : <span key={text.length - i}>{c}</span>))}
      </span>
    </span>
  );
}
