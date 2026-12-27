"use client";

import { EyeIcon, XIcon } from "@phosphor-icons/react";
import { AnimatePresence, motion, Reorder } from "motion/react";
import Image from "next/image";
import type { Ref } from "react";
import { Clock } from "./Clock.tsx";
import type { Lot } from "./lots.ts";
import styles from "./WatchTray.module.css";

type Props = {
  ref: Ref<HTMLElement>;
  lots: Lot[];
  dragging: boolean;
  onOrder: (ids: string[]) => void;
  onRemove: (id: string) => void;
  onOpen: (id: string) => void;
};

export function WatchTray({ ref, lots, dragging, onOrder, onRemove, onOpen }: Props) {
  return (
    <motion.aside ref={ref} layout className={`${styles.tray} ${dragging ? styles.waiting : ""}`} style={{ borderRadius: 36 }} aria-label="Watch tray">
      {(dragging || !lots.length) && (
        <motion.p layout="position">
          <EyeIcon size={22} weight="fill" aria-hidden />
          {dragging ? "Drop it here to watch it" : "Watching nothing yet"}
        </motion.p>
      )}
      <Reorder.Group axis="x" values={lots.map((l) => l.id)} onReorder={onOrder} className={styles.items}>
        <AnimatePresence initial={false}>
          {lots.map((lot) => (
            <Reorder.Item key={lot.id} value={lot.id} className={styles.item} initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.6 }}>
              <button type="button" className={styles.open} onClick={() => onOpen(lot.id)} aria-label={`Go to ${lot.title}`} title={lot.title}>
                <span className="paper" style={{ ["--paper" as string]: `var(--${lot.kind})` }}>
                  <Image src={`/lots/${lot.id}.webp`} alt="" width={64} height={48} draggable={false} />
                </span>
                <Clock endsAt={lot.endsAt} size={18} />
              </button>
              <button type="button" className={styles.remove} onClick={() => onRemove(lot.id)} aria-label={`Stop watching ${lot.title}`}>
                <XIcon size={16} weight="bold" aria-hidden />
              </button>
            </Reorder.Item>
          ))}
        </AnimatePresence>
      </Reorder.Group>
    </motion.aside>
  );
}
