"use client";

import { ArrowRightIcon, GavelIcon, PackageIcon } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { Clock } from "../../components/Clock.tsx";
import { KindFilter } from "../../components/KindFilter.tsx";
import { Page } from "../../components/Page.tsx";
import { Picture } from "../../components/Picture.tsx";
import { PriceRoll } from "../../components/PriceRoll.tsx";
import { useSaleroom } from "../../components/Saleroom.tsx";
import { useSite } from "../../components/Site.tsx";
import { Status } from "../../components/Status.tsx";
import { TurnOnHover } from "../../components/TurnOnHover.tsx";
import { useAnswer } from "../../components/useAnswer.ts";
import type { Kind } from "../../lib/messages.ts";
import { formatCents } from "../../lib/money.ts";
import styles from "./items.module.css";

const day = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", hour: "numeric", minute: "2-digit" });

function Mine() {
  const { me } = useSaleroom();
  const { lots, mine, sold } = useSite();
  const [answer] = useAnswer("me:items", {});
  const [filter, setFilter] = useState<Kind>();
  // What the server listed, and on top of it what has been won while the page is open.
  const fresh = sold
    .filter((s) => s.winner.paddle === me?.paddle && !answer?.items.some((i) => i.lot === s.lot))
    .map((s) => ({ ...s, cents: s.winner.cents, at: s.endedAt, made: "", deleted: false }));
  const items = answer ? [...fresh, ...answer.items] : [];
  const running = lots.filter((lot) => lot.open && mine.includes(lot.lot));

  return (
    <>
      <section>
        <h1>Your items</h1>
        <p>{items.length ? `${items.length} won, for ${formatCents(items.reduce((sum, i) => sum + i.cents, 0))} in play money. Move across an object to turn it.` : answer ? "Nothing yet. What you win stands here." : "One moment."}</p>
        {new Set(items.map((i) => i.kind)).size > 1 && <KindFilter kinds={items.map((i) => i.kind)} filter={filter} onFilter={setFilter} />}
        {answer && !items.length && (
          <Link href="/#room" className={styles.empty}>
            <PackageIcon size={48} weight="fill" aria-hidden />
            See what is on sale
            <ArrowRightIcon size={18} weight="bold" aria-hidden />
          </Link>
        )}
        <ul className={styles.shelf}>
          <AnimatePresence initial={false} mode="popLayout">
            {items
              .filter((i) => !filter || i.kind === filter)
              .map((item) => (
                <motion.li key={item.lot} layout initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }}>
                  <div className={`paper ${styles.stand}`} style={{ ["--paper" as string]: `var(--${item.kind})` }}>
                    <TurnOnHover src={item.picture} alt="" sizes="(min-width: 1024px) 33vw, 50vw" zoom={0.82} />
                    <strong>{formatCents(item.cents)}</strong>
                  </div>
                  <h2>
                    {item.deleted ? item.title : <Link href={`/lots/${item.item}`}>{item.title}</Link>}
                  </h2>
                  <p>{day.format(item.at)}</p>
                </motion.li>
              ))}
          </AnimatePresence>
        </ul>
      </section>

      {running.length > 0 && (
        <section>
          <h2>Still running</h2>
          <p>Lots you have bid on that are not over yet.</p>
          <ul className={styles.running}>
            {running.map((lot) => (
              <li key={lot.lot}>
                <Link href={`/lots/${lot.item}`}>
                  <span className="paper" style={{ ["--paper" as string]: `var(--${lot.kind})` }}>
                    <Picture src={lot.picture} alt="" width={96} height={72} />
                  </span>
                  <strong>{lot.title}</strong>
                  <Status status={lot.leader === me?.paddle ? "leading" : "outbid"} />
                  <PriceRoll cents={lot.cents} />
                  <Clock endsAt={lot.endsAt} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

/** Admins put lots on sale and do not buy, so there is nothing of theirs to show. */
function Shelf() {
  const { account } = useSaleroom();
  if (!account!.admin) return <Mine />;
  return (
    <section>
      <h1>Admins have no items</h1>
      <p>You put lots on sale and look after them, and only customers can bid and win.</p>
      <Link href="/admin/lots" className={styles.empty}>
        <GavelIcon size={48} weight="fill" aria-hidden />
        Look after the lots
        <ArrowRightIcon size={18} weight="bold" aria-hidden />
      </Link>
    </section>
  );
}

export const Items = () => (
  <Page title="Your items">
    <Shelf />
  </Page>
);
