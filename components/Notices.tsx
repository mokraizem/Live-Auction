"use client";

import { ArrowFatLinesUpIcon, ClockCountdownIcon, GavelIcon, HourglassMediumIcon, TrophyIcon, XIcon } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type Ref } from "react";
import type { LotSummary, ServerEvents } from "../lib/messages.ts";
import { formatCents } from "../lib/money.ts";
import { useSaleroom } from "./Saleroom.tsx";
import type { useBoard } from "./useLot.ts";
import styles from "./WatchTray.module.css";

const icons = { outbid: ArrowFatLinesUpIcon, closing: HourglassMediumIcon, won: TrophyIcon, sold: GavelIcon, late: ClockCountdownIcon };
const SHOWN = 3;
const STAYS = 9000; // ms
const SHORT = 60_000; // "closing" comes this long before the end
const THROWN = 80; // px sideways that count as thrown away

type News = { about: keyof typeof icons; item: string; title: string; kind: LotSummary["kind"]; text: string };
type Notice = News & { id: string };

/** Tells you what happened to lots you watch or bid on, unless you are looking at that lot. */
export function useNotices({ lots, mine, claims }: ReturnType<typeof useBoard>, watched: LotSummary[]) {
  const { socket, me, account } = useSaleroom();
  const path = usePathname();
  const [notices, setNotices] = useState<Notice[]>([]);
  const told = useRef(new Set<string>());

  function tell(news: News) {
    if (path === `/lots/${news.item}`) return;
    // One notice per lot: the newest is the one that matters.
    setNotices((all) => [...all.filter((n) => n.item !== news.item), { ...news, id: crypto.randomUUID() }].slice(-SHOWN));
  }

  // The listeners stay on for the life of the socket, and always see the latest render.
  const now = useRef({ lots, mine, watched, me, tell });
  now.current = { lots, mine, watched, me, tell };

  useEffect(() => {
    if (!socket) return;
    const outbid: ServerEvents["you:outbid"] = ({ item, cents }) => {
      const lot = now.current.lots.find((l) => l.item === item);
      if (lot) now.current.tell({ about: "outbid", item, title: lot.title, kind: lot.kind, text: `You were outbid. It is at ${formatCents(cents)}.` });
    };
    const sold: ServerEvents["board:sold"] = ({ lot, item, title, kind, winner }) => {
      const { me, mine, watched, tell } = now.current;
      const { paddle, cents } = winner;
      if (paddle === me?.paddle) tell({ about: "won", item, title, kind, text: `It is yours for ${formatCents(cents)}.` });
      else if (mine.includes(lot) || watched.some((l) => l.item === item)) tell({ about: "sold", item, title, kind, text: `Sold to paddle ${paddle} for ${formatCents(cents)}.` });
    };
    socket.on("you:outbid", outbid).on("board:sold", sold);
    return () => {
      socket.off("you:outbid", outbid).off("board:sold", sold);
    };
  }, [socket]);

  // What a guest won and is gone from the list was not signed in for in time, unless they have an account now.
  const held = useRef(claims);
  useEffect(() => {
    const lost = held.current.filter((c) => !claims.some((now) => now.lot === c.lot));
    held.current = claims;
    if (account === null) lost.filter((c) => c.until <= Date.now() + 2000).forEach(({ item, title, kind }) => now.current.tell({ about: "late", item, title, kind, text: "You did not sign in in time, so it went to the next bidder." }));
  }, [claims, account]);

  // A late bid can move the close, so the timers follow it. Each sale is announced once.
  const closes = watched.filter((l) => l.open).map((l) => `${l.lot} ${l.endsAt}`).join();
  useEffect(() => {
    const timers = now.current.watched.flatMap(({ lot, open, endsAt, item }) => {
      const wait = endsAt - SHORT - Date.now();
      if (!open || wait <= 0 || told.current.has(`${lot}`)) return [];
      return setTimeout(() => {
        const latest = now.current.watched.find((l) => l.item === item);
        if (!latest) return;
        told.current.add(`${lot}`);
        now.current.tell({ about: "closing", item, title: latest.title, kind: latest.kind, text: `One minute left, at ${formatCents(latest.cents)}.` });
      }, wait);
    });
    return () => timers.forEach(clearTimeout);
  }, [closes]);

  return <Notices notices={notices} onGone={(id) => setNotices((all) => all.filter((n) => n.id !== id))} />;
}

function Notices({ notices, onGone }: { notices: Notice[]; onGone: (id: string) => void }) {
  return (
    <div role="status" className={styles.notices}>
      <AnimatePresence mode="popLayout">
        {notices.map((notice) => (
          <One key={notice.id} notice={notice} onGone={() => onGone(notice.id)} />
        ))}
      </AnimatePresence>
    </div>
  );
}

/** Click to go to the lot, throw it sideways to be rid of it. It waits while the mouse or the keyboard is on it. */
function One({ ref, notice: { about, item, title, kind, text }, onGone }: { ref?: Ref<HTMLDivElement>; notice: Notice; onGone: () => void }) {
  const [held, setHeld] = useState(false);
  const thrown = useRef(false);
  const gone = useRef(onGone);
  gone.current = onGone;
  const Icon = icons[about];

  useEffect(() => {
    if (held) return;
    const timer = setTimeout(() => gone.current(), STAYS);
    return () => clearTimeout(timer);
  }, [held]);

  return (
    <motion.div
      ref={ref}
      layout="position"
      className={styles.notice}
      style={{ ["--paper" as string]: `var(--${kind})` }}
      initial={{ opacity: 0, y: 40, scale: 0.9 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      transition={{ type: "spring", stiffness: 420, damping: 32 }}
      drag="x"
      dragSnapToOrigin
      onDragStart={() => {
        thrown.current = true;
      }}
      onDragEnd={(_, { offset }) => {
        if (Math.abs(offset.x) > THROWN) onGone();
        setTimeout(() => (thrown.current = false)); // after the click that ends a drag
      }}
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      <Link
        href={`/lots/${item}`}
        draggable={false}
        onClick={(e) => {
          if (thrown.current) e.preventDefault();
          else onGone();
        }}
      >
        <span>
          <Icon size={24} weight="fill" aria-hidden />
        </span>
        <span>
          <strong>{title}</strong>
          <small>{text}</small>
        </span>
      </Link>
      <button type="button" className={styles.remove} onClick={onGone} aria-label="Dismiss">
        <XIcon size={16} weight="bold" aria-hidden />
      </button>
    </motion.div>
  );
}
