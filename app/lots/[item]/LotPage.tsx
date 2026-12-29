"use client";

import { ArrowLeftIcon, ClockClockwiseIcon, ClockCountdownIcon, CubeIcon, EyeIcon, HandPalmIcon, StairsIcon, WrenchIcon } from "@phosphor-icons/react";
import Link from "next/link";
import button from "../../../components/button.module.css";
import { Clock } from "../../../components/Clock.tsx";
import { GuestNotice } from "../../../components/GuestNotice.tsx";
import { Header } from "../../../components/Header.tsx";
import { LotTiles } from "../../../components/LotTiles.tsx";
import { objects } from "../../../components/objects.ts";
import page from "../../../components/page.module.css";
import { PriceLine } from "../../../components/PriceLine.tsx";
import { useSaleroom } from "../../../components/Saleroom.tsx";
import { useSite } from "../../../components/Site.tsx";
import { Stage } from "../../../components/Stage.tsx";
import { Talk } from "../../../components/Talk.tsx";
import { useBid } from "../../../components/useBid.tsx";
import { useChat } from "../../../components/useChat.ts";
import { useSale } from "../../../components/useSale.ts";
import type { LotState } from "../../../lib/messages.ts";
import { formatCents } from "../../../lib/money.ts";
import styles from "./lot.module.css";

export function LotPage({ first }: { first: LotState }) {
  const { connected, me, account } = useSaleroom();
  const { watching, toggleWatch } = useSite();
  const bidding = useBid();
  const sale = useSale(first, bidding);
  const chat = useChat(first.item);
  const { lot, leader } = sale;
  const credit = objects[lot.item]?.credit;

  const watched = watching.includes(lot.item);
  const watch = (
    <button type="button" className={styles.watch} aria-pressed={watched} onClick={() => toggleWatch(lot.item)}>
      <EyeIcon size={22} weight={watched ? "fill" : "regular"} aria-hidden />
      {watched ? "Watching this lot" : "Watch this lot"}
    </button>
  );

  return (
    <>
      <Header>
        <Link href="/" className={button.button}>
          <ArrowLeftIcon size={20} weight="bold" aria-hidden />
          All lots
        </Link>
      </Header>

      <main className={page.main}>
        <Stage sale={sale} talk="#talk" more={watch} after={lot.again ? "It goes back on sale in a moment." : "It is sold only once."} said={chat.said} />

        <Talk
          chat={chat}
          bids={lot.bids}
          bidders={sale.people}
          demo={sale.demo}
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
              {credit && <li>
                <CubeIcon size={24} aria-hidden />
                <span>
                  <strong>3D object by {credit.by}</strong>
                  <a href={credit.url}>{credit.name}</a>, {credit.licence}
                </span>
              </li>}
              <li>
                <ClockCountdownIcon size={24} aria-hidden />
                <span>
                  <strong>Guests have 5 minutes to sign in</strong>
                  If a guest wins and does not sign in in time, the lot goes to the next highest bidder for the price they bid
                </span>
              </li>
            </ul>
          </section>
        </div>

        <section>
          <h2>Closing next</h2>
          <LotTiles except={lot.item} most={4} />
        </section>
      </main>

      <div className={styles.bar} data-bar>
        <span>
          <small>{sale.status === "leading" ? "You lead" : !lot.open && leader ? `Paddle ${leader.paddle} won` : leader ? `Paddle ${leader.paddle} leads` : "Starts at"}</small>
          <strong>{formatCents(leader?.cents ?? lot.startCents)}</strong>
        </span>
        <Clock endsAt={sale.endsAt} closed={!lot.open && !lot.claimUntil} />
        {!account?.admin && <button type="button" className={`${button.button} ${button.bid}`} disabled={!sale.canBid} onClick={() => sale.bid(lot.nextCents)}>
          <HandPalmIcon size={20} weight="fill" aria-hidden />
          Bid {formatCents(lot.nextCents)}
        </button>}
      </div>

      <GuestNotice item={first.item} />
      {bidding.dialog}
    </>
  );
}
