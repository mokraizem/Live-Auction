"use client";

import type { Ref } from "react";
import { Clock } from "../components/Clock.tsx";
import { PriceRoll } from "../components/PriceRoll.tsx";
import type { LotSummary } from "../lib/messages.ts";
import styles from "./home.module.css";
import { Picture } from "../components/Picture.tsx";

/** The lot on the block, small, in the header. It takes over when the big one scrolls away. */
export function BlockChip({ ref, lot }: { ref: Ref<HTMLAnchorElement>; lot: LotSummary }) {
  return (
    <a ref={ref} href="#block" className={styles.chip} aria-label={`Back to ${lot.title}, on the block now`} title={`Back to ${lot.title}`}>
      <span className="paper" style={{ ["--paper" as string]: `var(--${lot.kind})` }}>
        <Picture src={lot.picture} alt="" width={64} height={48} draggable={false} />
      </span>
      <PriceRoll cents={lot.cents} />
      <Clock endsAt={lot.endsAt} closed={!lot.open} size={18} />
    </a>
  );
}
