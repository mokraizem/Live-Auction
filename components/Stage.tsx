"use client";

import { UsersThreeIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { BidPanel } from "./BidPanel.tsx";
import { Crowd } from "./Crowd.tsx";
import { objects } from "./objects.ts";
import { ObjectViewer } from "./ObjectViewer.tsx";
import { PictureViewer } from "./PictureViewer.tsx";
import page from "./page.module.css";
import type { useSale } from "./useSale.ts";

export type Said = { paddle: number; text: string } | undefined; // the newest message, for a few seconds

type Props = { sale: ReturnType<typeof useSale>; talk: string; more?: ReactNode; after: string; said?: Said };

/** One lot on its paper: the object, the room in front of it, and the panel to bid from. */
export function Stage({ sale, talk, more, after, said }: Props) {
  const { lot, count, leader, highlighted, point } = sale;
  const parts = objects[lot.item]?.parts; // only the seven objects can be turned around
  const [part, setPart] = useState<number>();

  return (
    <section className={`paper ${page.stage}`} style={{ ["--paper" as string]: `var(--${lot.kind})` }}>
      <div className={page.block}>
        <div className={page.title}>
          <h1>{lot.title}</h1>
          <p>{lot.made}</p>
          <Link href={talk} className={page.people} title="See who is here, and chat">
            <UsersThreeIcon size={22} weight="fill" aria-hidden />
            {count > 1 ? `${count} people in the room` : count ? "Only you are here" : "Entering the room"}
          </Link>
          {more}
          <p className={page.note} aria-live="polite">
            {part === undefined ? (
              parts ? "Drag to turn it, double‑click to look closer" : "Double‑click to look closer, then move across it"
            ) : (
              <>
                <strong>{parts![part]!.name}</strong> {parts![part]!.note}
              </>
            )}
          </p>
        </div>
        {parts ? <ObjectViewer item={lot.item} alt={lot.title} lift={lot.item === "camera" ? 0 : 84} active={part} onActive={setPart} /> : <PictureViewer src={lot.picture} alt={lot.title} />}
        <Crowd bidders={sale.bidders.slice(0, 7)} leader={leader?.paddle} highlighted={highlighted} onHighlight={point} onPick={sale.follow} said={said} />
      </div>
      <BidPanel
        lot={{ ...lot, cents: leader?.cents ?? lot.startCents }}
        status={sale.status}
        endsAt={sale.endsAt}
        me={sale.me}
        waiting={sale.waiting}
        message={sale.problem}
        highlighted={highlighted}
        onHighlight={point}
        onBid={sale.bid}
      >
        <p>{after}</p>
      </BidPanel>
    </section>
  );
}
