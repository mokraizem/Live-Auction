"use client";

import Image from "next/image";
import Link from "next/link";
import { Clock } from "./Clock.tsx";
import styles from "./LotTiles.module.css";
import { PriceRoll } from "./PriceRoll.tsx";
import { useSite } from "./Site.tsx";

/** Links to the other lots, the one closing soonest first. */
export function LotTiles({ except, most }: { except: string; most: number }) {
  const lots = useSite()
    .lots.filter((lot) => lot.item !== except)
    .sort((a, b) => Number(b.open) - Number(a.open) || a.endsAt - b.endsAt)
    .slice(0, most);

  return (
    <ul className={styles.tiles}>
      {lots.map((lot) => (
        <li key={lot.item}>
          <Link href={`/lots/${lot.item}`}>
            <span className={`paper ${styles.picture}`} style={{ ["--paper" as string]: `var(--${lot.kind})` }}>
              <Image src={`/lots/${lot.item}.webp`} alt="" width={1200} height={900} sizes="(min-width: 1024px) 25vw, 240px" draggable={false} />
            </span>
            <span className={styles.title}>{lot.title}</span>
            <span className={styles.cents}>
              <PriceRoll cents={lot.cents} />
            </span>
            <Clock endsAt={lot.endsAt} closed={!lot.open} />
          </Link>
        </li>
      ))}
    </ul>
  );
}
