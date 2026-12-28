"use client";

import { useSyncExternalStore } from "react";
import styles from "./Clock.module.css";

// One timer for every clock on the page.
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;
let now = 0;

function subscribe(listener: () => void) {
  now = Date.now();
  listeners.add(listener);
  timer ??= setInterval(() => {
    now = Date.now();
    listeners.forEach((l) => l());
  }, 500);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) {
      clearInterval(timer);
      timer = undefined;
    }
  };
}

/** Seconds left, or undefined before the page is running in the browser. */
export function useSecondsLeft(endsAt: number | undefined) {
  return useSyncExternalStore(
    subscribe,
    () => (endsAt === undefined ? undefined : Math.max(0, Math.ceil((endsAt - (now || Date.now())) / 1000))),
    () => undefined,
  );
}

export const formatSeconds = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

type Props = {
  endsAt: number | undefined;
  size?: number;
  closed?: boolean; // left out: closed at zero
};

export function Clock({ endsAt, size = 20, closed }: Props) {
  const left = useSecondsLeft(endsAt);
  const over = closed ?? left === 0;
  const soon = !over && left !== undefined && left <= 60;
  return (
    <span className={`${styles.clock} ${soon ? styles.soon : ""}`} style={{ fontSize: size * 0.8 }}>
      <svg viewBox="0 0 20 20" width={size} height={size} aria-hidden="true">
        <circle cx="10" cy="10" r="8" pathLength="60" className={styles.track} />
        {/* The ring empties over the last minute. */}
        <circle cx="10" cy="10" r="8" pathLength="60" className={styles.ring} strokeDasharray={`${over ? 0 : Math.min(left ?? 60, 60)} 60`} />
      </svg>
      <span role="timer">{over ? "Closed" : left === undefined ? "–:––" : formatSeconds(left)}</span>
    </span>
  );
}
