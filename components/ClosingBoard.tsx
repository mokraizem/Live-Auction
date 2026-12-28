"use client";

import { ArrowDownIcon, ArrowUpIcon, ClockIcon, EyeIcon, GavelIcon, TagIcon, type Icon } from "@phosphor-icons/react";
import { motion, useMotionValue, useSpring } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import type { LotSummary } from "../lib/messages.ts";
import button from "./button.module.css";
import { Clock } from "./Clock.tsx";
import styles from "./ClosingBoard.module.css";
import { kinds } from "./kinds.ts";
import { PriceRoll } from "./PriceRoll.tsx";

const columns: { name: string; icon: Icon; value: (lot: LotSummary) => number }[] = [
  { name: "Time left", icon: ClockIcon, value: (l) => (l.open ? l.endsAt : Infinity) },
  { name: "Price", icon: TagIcon, value: (l) => l.cents },
  { name: "Bids", icon: GavelIcon, value: (l) => l.bids },
];

type Props = { lots: LotSummary[]; watching: string[]; onWatch: (item: string) => void };

export function ClosingBoard({ lots, watching, onWatch }: Props) {
  const [sort, setSort] = useState({ column: 0, up: true });
  const [pointed, setPointed] = useState<LotSummary>();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const spring = { stiffness: 500, damping: 40 };
  const followX = useSpring(x, spring);
  const followY = useSpring(y, spring);

  const { value } = columns[sort.column]!;
  const rows = lots.toSorted((a, b) => (value(a) === value(b) ? 0 : (value(a) - value(b)) * (sort.up ? 1 : -1)));
  const Arrow = sort.up ? ArrowUpIcon : ArrowDownIcon;

  return (
    <div className={styles.board}>
      <div className={styles.sorts} role="group" aria-label="Sort by">
        {columns.map(({ name, icon: Icon }, i) => (
          <button
            key={name}
            type="button"
            className={button.button}
            aria-pressed={sort.column === i}
            onClick={() => setSort({ column: i, up: sort.column === i ? !sort.up : i === 0 })}
          >
            <Icon size={20} weight="fill" aria-hidden />
            {name}
            {sort.column === i && <Arrow size={16} weight="bold" aria-label={sort.up ? "lowest first" : "highest first"} />}
          </button>
        ))}
      </div>

      <ul
        onPointerMove={(e) => {
          x.set(e.clientX);
          y.set(e.clientY);
        }}
        onPointerLeave={() => setPointed(undefined)}
      >
        {rows.map((lot) => {
          const Kind = kinds[lot.kind].icon;
          const watched = watching.includes(lot.item);
          return (
            <motion.li
              key={lot.item}
              layout="position"
              transition={{ type: "spring", stiffness: 420, damping: 38 }}
              style={{ ["--paper" as string]: `var(--${lot.kind})` }}
              onPointerEnter={(e) => {
                if (e.pointerType !== "mouse") return;
                if (!pointed) {
                  followX.jump(e.clientX);
                  followY.jump(e.clientY);
                }
                setPointed(lot);
              }}
            >
              <span className={styles.kind}>
                <Kind size={24} weight="fill" aria-hidden />
              </span>
              <Link href={`/lots/${lot.item}`} className={styles.title}>
                {lot.title}
                <small>{lot.made}</small>
              </Link>
              <span className={styles.bids}>
                <GavelIcon size={18} aria-hidden /> {lot.bids}
                <span className="hidden"> bids</span>
              </span>
              <PriceRoll cents={lot.cents} />
              <Clock endsAt={lot.endsAt} closed={!lot.open} />
              <button type="button" className={`${button.button} ${button.round}`} aria-pressed={watched} aria-label={`Watch ${lot.title}`} onClick={() => onWatch(lot.item)}>
                <EyeIcon size={22} weight={watched ? "fill" : "regular"} aria-hidden />
              </button>
            </motion.li>
          );
        })}
      </ul>

      {pointed && (
        <motion.div className={`paper ${styles.peek}`} style={{ x: followX, y: followY, ["--paper" as string]: `var(--${pointed.kind})` }} aria-hidden="true">
          <Image src={`/lots/${pointed.item}.webp`} alt="" width={240} height={180} />
        </motion.div>
      )}
    </div>
  );
}
