"use client";

import { StopCircleIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Clock } from "../../components/Clock.tsx";
import { Picture } from "../../components/Picture.tsx";
import { PriceRoll } from "../../components/PriceRoll.tsx";
import { useSaleroom } from "../../components/Saleroom.tsx";
import { useSite } from "../../components/Site.tsx";
import { useAnswer } from "../../components/useAnswer.ts";
import type { Overview as Numbers } from "../../lib/messages.ts";
import { formatCents } from "../../lib/money.ts";
import styles from "./admin.module.css";
import { Sure } from "./Sure.tsx";

const hour = new Intl.DateTimeFormat("en-US", { hour: "numeric" });
const FRESH = 10_000; // ms between two looks at the numbers

/** What was sold in each of the last 24 hours. Point at an hour, or walk through them with the arrow keys. */
function Hours({ hours }: { hours: Numbers["hours"] }) {
  const [pointed, setPointed] = useState<number>();
  const most = Math.max(1, ...hours.map((h) => h.cents));
  const shown = pointed === undefined ? undefined : hours[pointed];
  const total = hours.reduce((sum, h) => ({ sold: sum.sold + h.sold, cents: sum.cents + h.cents }), { sold: 0, cents: 0 });
  const { sold, cents } = shown ?? total;

  return (
    <section className={styles.card}>
      <h2>Sold in the last 24 hours</h2>
      <p aria-live="polite">
        <strong>{formatCents(cents)}</strong> {sold === 1 ? "from 1 lot" : `from ${sold} lots`}
        {shown && `, ${hour.format(shown.at)} to ${hour.format(shown.at + 3_600_000)}`}
      </p>
      <div
        className={styles.bars}
        role="slider"
        tabIndex={0}
        aria-label="Hour"
        aria-valuemin={0}
        aria-valuemax={hours.length - 1}
        aria-valuenow={pointed ?? hours.length - 1}
        aria-valuetext={shown ? `${hour.format(shown.at)}: ${formatCents(shown.cents)}, ${shown.sold} lots` : "All 24 hours"}
        onPointerLeave={() => setPointed(undefined)}
        onBlur={() => setPointed(undefined)}
        onKeyDown={(e) => {
          const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
          if (!by) return;
          e.preventDefault();
          setPointed(Math.min(hours.length - 1, Math.max(0, (pointed ?? (by > 0 ? -1 : hours.length)) + by)));
        }}
      >
        {hours.map((h, i) => (
          <span key={h.at} data-on={pointed === i || undefined} onPointerEnter={() => setPointed(i)}>
            <i style={{ scale: `1 ${h.cents / most}` }} />
          </span>
        ))}
      </div>
      <div className={styles.axis} aria-hidden="true">
        {hours.filter((_, i) => i % 6 === 0).map((h) => <span key={h.at}>{hour.format(h.at)}</span>)}
        <span>Now</span>
      </div>
    </section>
  );
}

export function Overview() {
  const { ask } = useSaleroom();
  const { lots, people } = useSite();
  const [answer, again] = useAnswer("admin:overview", {});

  useEffect(() => {
    const timer = setInterval(again, FRESH);
    return () => clearInterval(timer);
  }, [again]);

  const numbers = answer?.overview;
  const open = lots.filter((lot) => lot.open).sort((a, b) => a.endsAt - b.endsAt);

  return (
    <>
      <h1>Overview</h1>
      <dl className={styles.numbers}>
        {(
          [
            ["Online now", numbers?.online],
            ["Accounts", numbers?.accounts],
            ["Guests with a paddle", numbers?.guests],
            ["Winners who still have to sign in", numbers?.waiting],
          ] as const
        ).map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value ?? "–"}</dd>
          </div>
        ))}
      </dl>

      {numbers && <Hours hours={numbers.hours} />}

      <section className={styles.card}>
        <h2>On sale right now</h2>
        <ul className={styles.rows}>
          {open.map((lot) => (
            <li key={lot.item}>
              <span className={`paper ${styles.thumb}`} style={{ ["--paper" as string]: `var(--${lot.kind})` }}>
                <Picture src={lot.picture} alt="" width={64} height={48} />
              </span>
              <Link href={`/lots/${lot.item}`} className={styles.main}>
                {lot.title}
                <small>
                  {lot.leader ? `Paddle ${lot.leader} leads, ` : ""}
                  {lot.bids === 1 ? "1 bid" : `${lot.bids} bids`}, {people[lot.item] ?? 0} in the room
                </small>
              </Link>
              <PriceRoll cents={lot.cents} />
              <Clock endsAt={lot.endsAt} />
              <Sure ask="End it, no winner?" label={`Stop the sale of ${lot.title}`} onSure={() => ask("admin:sale", { slug: lot.item, on: false })}>
                <StopCircleIcon size={20} weight="fill" aria-hidden />
                Stop
              </Sure>
            </li>
          ))}
          {!open.length && <li>Nothing is on sale. Put something on sale under Lots.</li>}
        </ul>
      </section>
    </>
  );
}
