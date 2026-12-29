"use client";

import { CheckCircleIcon, WarningCircleIcon } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import styles from "./admin.module.css";

type Message = { text: string; failed: boolean; id: number };

const Context = createContext<(text: string, failed?: boolean) => void>(() => {});

/** Tells the admin what a click did, or that it did not work. */
export const useTell = () => useContext(Context);

export function Told({ children }: { children: ReactNode }) {
  const [told, setTold] = useState<Message>();
  useEffect(() => {
    if (!told) return;
    const timer = setTimeout(() => setTold(undefined), 6000);
    return () => clearTimeout(timer);
  }, [told]);

  return (
    <Context value={(text, failed = false) => setTold({ text, failed, id: Date.now() })}>
      {children}
      <div role="status" className={styles.told}>
        <AnimatePresence mode="wait">
          {told && (
            <motion.button type="button" key={told.id} title="Click to close" onClick={() => setTold(undefined)} data-failed={told.failed || undefined} initial={{ opacity: 0, y: -24, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -12 }} transition={{ type: "spring", stiffness: 500, damping: 34 }}>
              {told.failed ? <WarningCircleIcon size={24} weight="fill" aria-hidden /> : <CheckCircleIcon size={24} weight="fill" aria-hidden />}
              {told.text}
            </motion.button>
          )}
        </AnimatePresence>
      </div>
    </Context>
  );
}
