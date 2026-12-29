"use client";

import { useEffect, useState, type ReactNode } from "react";
import button from "../../components/button.module.css";
import styles from "./admin.module.css";

/** For what cannot be taken back: the first click asks, a second one within four seconds does it. */
export function Sure({ children, ask, label, onSure }: { children: ReactNode; ask: string; label: string; onSure: () => void }) {
  const [asking, setAsking] = useState(false);
  useEffect(() => {
    if (!asking) return;
    const timer = setTimeout(() => setAsking(false), 4000);
    return () => clearTimeout(timer);
  }, [asking]);
  return (
    <button
      type="button"
      className={`${button.button} ${asking ? styles.sure : ""}`}
      aria-label={asking ? `${ask} ${label}` : label}
      onClick={() => {
        setAsking(!asking);
        if (asking) onSure();
      }}
    >
      {asking ? ask : children}
    </button>
  );
}
