"use client";

import { ProhibitIcon } from "@phosphor-icons/react";
import { MotionConfig } from "motion/react";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { LotSummary, Sale } from "../lib/messages.ts";
import { AccountDialog, type AccountForm } from "./AccountDialog.tsx";
import { Claims } from "./Claims.tsx";
import { useNotices } from "./Notices.tsx";
import { useBoard } from "./useLot.ts";
import { useSaleroom } from "./Saleroom.tsx";
import { WatchTray } from "./WatchTray.tsx";
import styles from "./WatchTray.module.css";

const WATCHED = "watching";
const NEAR = 40; // px around the tray that still count as dropped in it

type Shared = ReturnType<typeof useBoard> & {
  watching: string[];
  toggleWatch: (item: string) => void;
  openAccount: (form: AccountForm) => void;
  dragged: (item: string, dragging: boolean, e: PointerEvent) => void; // a lot is on its way to the tray, or let go
};

const Context = createContext<Shared | undefined>(undefined);

export const useSite = () => useContext(Context)!;

/** What every page shares: the live board, the lots you watch, and the notices about them. */
export function Site({ firstLots, firstSold, children }: { firstLots: LotSummary[]; firstSold: Sale[]; children: ReactNode }) {
  const board = useBoard(firstLots, firstSold);
  const { lots } = board;
  const path = usePathname();
  const tray = useRef<HTMLDivElement>(null);
  const [watching, setWatching] = useState<string[]>([]);
  const { blocked } = useSaleroom();
  const [form, setForm] = useState<AccountForm>();
  const [dragging, setDragging] = useState(false);
  const watched = watching.flatMap((item) => lots.find((lot) => lot.item === item) ?? []);
  const notices = useNotices(board, watched);

  useEffect(() => {
    try {
      const kept: unknown = JSON.parse(localStorage.getItem(WATCHED) ?? "[]");
      if (Array.isArray(kept)) setWatching(kept.filter((item) => typeof item === "string"));
    } catch {} // nothing kept, or storage is off
  }, []);

  function watch(items: string[]) {
    setWatching(items);
    try {
      localStorage.setItem(WATCHED, JSON.stringify(items));
    } catch {}
  }

  const toggleWatch = (item: string) => watch(watching.includes(item) ? watching.filter((w) => w !== item) : [...watching, item]);

  function dragged(item: string, isDragging: boolean, e: PointerEvent) {
    setDragging(isDragging);
    if (isDragging || watching.includes(item)) return;
    const box = tray.current!.getBoundingClientRect();
    if (e.clientX > box.left - NEAR && e.clientX < box.right + NEAR && e.clientY > box.top - NEAR) watch([...watching, item]);
  }

  return (
    <Context value={{ ...board, watching, toggleWatch, dragged, openAccount: setForm }}>
      <MotionConfig reducedMotion="user">
        {children}
        {form && <AccountDialog first={form} onClose={() => setForm(undefined)} />}
        <WatchTray ref={tray} lots={watched} dragging={dragging} empty={path === "/"} notices={
            <>
              {notices}
              <Claims claims={board.claims} busy={form !== undefined} onAccount={setForm} />
              {blocked && (
                <p className={styles.blocked} role="alert">
                  <ProhibitIcon size={22} weight="fill" aria-hidden />
                  An admin has blocked you, so you can look around but not go in or bid.
                </p>
              )}
            </>
          } onOrder={watch} onRemove={toggleWatch} />
      </MotionConfig>
    </Context>
  );
}
