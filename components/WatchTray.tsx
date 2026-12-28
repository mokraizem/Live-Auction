"use client";

import { EyeIcon, XIcon } from "@phosphor-icons/react";
import { AnimatePresence, motion, Reorder } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import type { KeyboardEvent, ReactNode, Ref } from "react";
import type { LotSummary } from "../lib/messages.ts";
import { Clock } from "./Clock.tsx";
import styles from "./WatchTray.module.css";

type Props = {
  ref: Ref<HTMLDivElement>;
  lots: LotSummary[];
  dragging: boolean;
  empty: boolean; // show it even with nothing in it, where lots can be dragged to it
  notices: ReactNode;
  onOrder: (items: string[]) => void;
  onRemove: (item: string) => void;
};

export function WatchTray({ ref, lots, dragging, empty, notices, onOrder, onRemove }: Props) {
  /** The arrow keys do what dragging sideways does. */
  function move(e: KeyboardEvent<HTMLAnchorElement>, item: string) {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!by) return;
    e.preventDefault();
    const items = lots.map((l) => l.item);
    const to = items.indexOf(item) + by;
    if (to < 0 || to >= items.length) return;
    onOrder(items.filter((i) => i !== item).toSpliced(to, 0, item));
    const link = e.currentTarget;
    requestAnimationFrame(() => link.focus()); // moving it in the page can drop the focus
  }

  return (
    <aside className={styles.dock} aria-label="Watched lots">
      {notices}
      {(empty || dragging || lots.length > 0) && (
        <motion.div ref={ref} layout className={`${styles.tray} ${dragging ? styles.waiting : lots.length ? "" : styles.none}`} style={{ borderRadius: 36 }}>
          {(dragging || !lots.length) && (
            <motion.p layout="position">
              <EyeIcon size={22} weight="fill" aria-hidden />
              {dragging ? "Drop it here to watch it" : "Watching nothing yet"}
            </motion.p>
          )}
          <Reorder.Group axis="x" values={lots.map((l) => l.item)} onReorder={onOrder} className={styles.items}>
            <AnimatePresence initial={false}>
              {lots.map((lot) => (
                <Reorder.Item key={lot.item} value={lot.item} className={styles.item} initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.6 }}>
                  <Link href={`/lots/${lot.item}`} className={styles.open} draggable={false} aria-label={`Go to ${lot.title}, or move it with the left and right arrow keys`} title={lot.title} onKeyDown={(e) => move(e, lot.item)}>
                    <span className="paper" style={{ ["--paper" as string]: `var(--${lot.kind})` }}>
                      <Image src={`/lots/${lot.item}.webp`} alt="" width={64} height={48} draggable={false} />
                    </span>
                    <Clock endsAt={lot.endsAt} closed={!lot.open} size={18} />
                  </Link>
                  <button type="button" className={styles.remove} onClick={() => onRemove(lot.item)} aria-label={`Stop watching ${lot.title}`}>
                    <XIcon size={16} weight="bold" aria-hidden />
                  </button>
                </Reorder.Item>
              ))}
            </AnimatePresence>
          </Reorder.Group>
        </motion.div>
      )}
    </aside>
  );
}
