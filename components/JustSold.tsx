"use client";

import { GavelIcon } from "@phosphor-icons/react";
import { useState } from "react";
import type { Sale } from "../lib/messages.ts";
import { formatCents } from "../lib/money.ts";
import styles from "./JustSold.module.css";
import { PriceLine } from "./PriceLine.tsx";
import { Picture } from "./Picture.tsx";

/** The price climb in small, one step per bid. */
function Climb({ sale }: { sale: Sale }) {
  const bids = sale.bids.toReversed();
  const from = bids[0]!;
  const last = bids.at(-1)!;
  const x = (at: number) => ((at - from.at) / Math.max(1, last.at - from.at)) * 94;
  const y = (cents: number) => 34 - ((cents - from.cents) / Math.max(sale.stepCents, last.cents - from.cents)) * 30;
  return (
    <svg viewBox="0 0 100 36" preserveAspectRatio="none" aria-hidden="true">
      <path d={bids.map((b, i) => (i ? `H${x(b.at)}V${y(b.cents)}` : `M0 ${y(b.cents)}`)).join("") + "H100"} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function JustSold({ sold, me, long = false }: { sold: Sale[]; me: number | undefined; long?: boolean }) {
  const [chosen, setChosen] = useState<number>();
  const [pointed, setPointed] = useState<number>();
  const sale = sold.find((s) => s.lot === chosen) ?? sold[0];

  if (!sale) {
    return (
      <p className={styles.none}>
        <GavelIcon size={24} weight="fill" aria-hidden />
        Nothing has sold yet. The first lot that closes with a bid shows up here at once.
      </p>
    );
  }

  const Title = long ? "h2" : "h3"; // the results page has no heading of its own above it
  const winner = (s: Sale) => (s.winner.paddle === me ? "you" : `${s.winner.name}, paddle ${s.winner.paddle}`);

  return (
    <div className={`${styles.sold} ${long ? styles.long : ""}`}>
      <ul>
        {sold.map((s) => (
          <li key={s.lot}>
            <button type="button" aria-pressed={s === sale} style={{ ["--paper" as string]: `var(--${s.kind})` }} onClick={() => setChosen(s.lot)}>
              <span className={`paper ${styles.picture}`}>
                <Picture src={s.picture} alt="" width={96} height={72} />
              </span>
              <span className={styles.name}>
                {s.title}
                <small>To {winner(s)}</small>
              </span>
              <Climb sale={s} />
              <strong>{formatCents(s.winner.cents)}</strong>
            </button>
          </li>
        ))}
      </ul>
      <div className={styles.climb}>
        <Title>{sale.title}</Title>
        <p>
          Sold to {winner(sale)} for {formatCents(sale.winner.cents)}. It started at {formatCents(sale.startCents)}.{sale.passed && " Someone bid more as a guest and did not sign in in time."}
        </p>
        <PriceLine key={sale.lot} bids={sale.bids} startCents={sale.startCents} stepCents={sale.stepCents} me={me} highlighted={pointed} onHighlight={setPointed} />
      </div>
    </div>
  );
}
