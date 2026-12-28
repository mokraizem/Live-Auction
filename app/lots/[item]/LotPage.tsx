"use client";

import { ArrowLeftIcon, ClockClockwiseIcon, CubeIcon, HandPalmIcon, StairsIcon, WrenchIcon } from "@phosphor-icons/react";
import { MotionConfig } from "motion/react";
import Link from "next/link";
import button from "../../../components/button.module.css";
import { Clock } from "../../../components/Clock.tsx";
import { Header } from "../../../components/Header.tsx";
import { LotTiles } from "../../../components/LotTiles.tsx";
import { objects } from "../../../components/objects.ts";
import page from "../../../components/page.module.css";
import { PriceLine } from "../../../components/PriceLine.tsx";
import { useSaleroom } from "../../../components/Saleroom.tsx";
import { Stage } from "../../../components/Stage.tsx";
import { Talk } from "../../../components/Talk.tsx";
import { useBid } from "../../../components/useBid.tsx";
import { useChat } from "../../../components/useChat.ts";
import { useSale } from "../../../components/useSale.ts";
import type { LotState, LotSummary } from "../../../lib/messages.ts";
import { formatCents } from "../../../lib/money.ts";
import styles from "./lot.module.css";

export function LotPage({ first, board }: { first: LotState; board: LotSummary[] }) {
  const { connected, me } = useSaleroom();
  const bidding = useBid();
  const sale = useSale(first, bidding);
  const chat = useChat(first.item);
  const { lot, leader } = sale;
  const { credit } = objects[lot.item]!;

  return (
    <MotionConfig reducedMotion="user">
      <Header>
        <Link href="/" className={`${button.button} ${styles.back}`}>
          <ArrowLeftIcon size={20} weight="bold" aria-hidden />
          All lots
        </Link>
      </Header>

      <main className={page.main}>
        <Stage sale={sale} talk="#talk" after="It goes back on sale in a moment." said={chat.said} />

        <Talk
          chat={chat}
          bids={lot.bids}
          bidders={sale.people}
          count={sale.count}
          leader={leader?.paddle}
          me={me}
          connected={connected}
          followed={sale.followed}
          onFollow={sale.follow}
          onJoin={bidding.askPaddle}
        />

        <div className={styles.columns}>
          <section>
            <h2>How the price climbed</h2>
            <p>Move along the line to see each bid. Double-click to replay it.{sale.me && " Yellow marks are yours."}</p>
            <PriceLine bids={lot.bids} startCents={lot.startCents} stepCents={lot.stepCents} me={sale.me} highlighted={sale.highlighted} onHighlight={sale.point} />
          </section>
          <section>
            <h2>About this lot</h2>
            <ul className={styles.facts}>
              <li>
                <WrenchIcon size={24} aria-hidden />
                <span>
                  <strong>Condition</strong>
                  {lot.condition}
                </span>
              </li>
              <li>
                <StairsIcon size={24} aria-hidden />
                <span>
                  <strong>Each bid adds at least {formatCents(lot.stepCents)}</strong>
                  Starts at {formatCents(lot.startCents)}, play money
                </span>
              </li>
              <li>
                <ClockClockwiseIcon size={24} aria-hidden />
                <span>
                  <strong>Late bids add time</strong>A bid in the last 15 seconds moves the close
                </span>
              </li>
              <li>
                <CubeIcon size={24} aria-hidden />
                <span>
                  <strong>3D object by {credit.by}</strong>
                  <a href={credit.url}>{credit.name}</a>, {credit.licence}
                </span>
              </li>
            </ul>
          </section>
        </div>

        <section>
          <h2>Closing next</h2>
          <LotTiles first={board} except={lot.item} most={4} />
        </section>
      </main>

      <div className={styles.bar}>
        <span>
          <small>{sale.status === "leading" ? "You lead" : leader ? `Paddle ${leader.paddle} leads` : "Starts at"}</small>
          <strong>{formatCents(leader?.cents ?? lot.startCents)}</strong>
        </span>
        <Clock endsAt={sale.endsAt} closed={!lot.open} />
        <button type="button" className={`${button.button} ${button.bid}`} disabled={!sale.canBid} onClick={() => sale.bid(lot.nextCents)}>
          <HandPalmIcon size={20} weight="fill" aria-hidden />
          Bid {formatCents(lot.nextCents)}
        </button>
      </div>

      {bidding.dialog}
    </MotionConfig>
  );
}
