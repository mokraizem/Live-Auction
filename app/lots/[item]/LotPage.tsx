"use client";

import { ArrowLeftIcon, ClockClockwiseIcon, CubeIcon, HandPalmIcon, StairsIcon, UsersThreeIcon, WrenchIcon } from "@phosphor-icons/react";
import { MotionConfig } from "motion/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { BidPanel } from "../../../components/BidPanel.tsx";
import button from "../../../components/button.module.css";
import { Clock, useSecondsLeft } from "../../../components/Clock.tsx";
import { Crowd } from "../../../components/Crowd.tsx";
import { Header } from "../../../components/Header.tsx";
import { LotTiles } from "../../../components/LotTiles.tsx";
import { objects } from "../../../components/objects.ts";
import { ObjectViewer } from "../../../components/ObjectViewer.tsx";
import { PaddleDialog } from "../../../components/PaddleDialog.tsx";
import page from "../../../components/page.module.css";
import { PriceLine } from "../../../components/PriceLine.tsx";
import { useSaleroom } from "../../../components/Saleroom.tsx";
import type { LotStatus } from "../../../components/Status.tsx";
import { useLot } from "../../../components/useLot.ts";
import type { LotState, LotSummary, Refusal } from "../../../lib/messages.ts";
import { formatCents } from "../../../lib/money.ts";
import styles from "./lot.module.css";

const refusals: Record<Refusal | "no-answer", string> = {
  invalid: "That bid did not make sense to the server. Reload the page and try again.",
  "slow-down": "That was a lot of bids at once. Wait a second.",
  "signed-out": "Your session ended. Reload the page to join again.",
  "no-paddle": "Pick a paddle first.",
  "paddle-taken": "That paddle is taken.",
  "has-paddle": "You already have a paddle.",
  "not-found": "This lot is gone. Reload the page.",
  closed: "Too late, the lot has closed.",
  "too-low": "Someone was faster. The price has gone up.",
  leading: "You already hold the top bid.",
  failed: "The server could not save that bid. Try again.",
  "no-answer": "No answer from the server. Check the latest bids before you try again.",
};

export function LotPage({ first, board }: { first: LotState; board: LotSummary[] }) {
  const { connected, me, setMe, offset } = useSaleroom();
  const { lot, people, placeBid } = useLot(first.item, first);
  const [part, setPart] = useState<number>();
  const [pointed, setPointed] = useState<number>();
  const [followed, setFollowed] = useState<number>();
  const [asking, setAsking] = useState<number>(); // the bid that waits for a paddle
  const [waiting, setWaiting] = useState(false);
  const [message, setMessage] = useState<string>();
  const [begun, setBegun] = useState(false); // the server's page cannot know the connection, so it does not say "Reconnecting"

  useEffect(() => {
    const timer = setTimeout(() => setBegun(true), 2500);
    return () => clearTimeout(timer);
  }, []);

  const { parts, credit } = objects[lot.item]!;
  const leader = lot.bids[0];
  const endsAt = lot.endsAt - offset;
  const left = useSecondsLeft(endsAt);
  const highlighted = pointed ?? followed;

  const status: LotStatus = !lot.open
    ? leader ? "sold" : "unsold"
    : !connected && begun ? "offline"
    : me && leader?.paddle === me.paddle ? "leading"
    : me && lot.bids.some((b) => b.paddle === me.paddle) ? "outbid"
    : left !== undefined && left <= 60 ? "closing"
    : "open";

  async function send(cents: number) {
    setWaiting(true);
    setMessage(undefined);
    const refused = await placeBid(cents);
    setWaiting(false);
    if (refused) setMessage(refusals[refused]);
  }

  const bid = (cents: number) => (me ? void send(cents) : setAsking(cents));

  // Everyone here with a paddle, and whoever leads even if they have left.
  const bidders = people.bidders.filter((b) => b.paddle !== me?.paddle);
  if (leader && leader.paddle !== me?.paddle && !bidders.some((b) => b.paddle === leader.paddle)) bidders.push(leader);
  const cannotBid = !lot.open || !connected || waiting || status === "leading";

  return (
    <MotionConfig reducedMotion="user">
      <Header>
        <div className={styles.tools}>
          <Link href="/" className={`${button.button} ${styles.back}`}>
            <ArrowLeftIcon size={20} weight="bold" aria-hidden />
            All lots
          </Link>
          {me && (
            <span className={styles.me} title={`${me.name}, paddle ${me.paddle}`}>
              <span className="hidden">Your paddle: </span>
              {me.paddle}
            </span>
          )}
        </div>
      </Header>

      <main className={page.main}>
        <section className={`paper ${page.stage}`} style={{ ["--paper" as string]: `var(--${lot.kind})` }}>
          <div className={page.block}>
            <div className={page.title}>
              <h1>{lot.title}</h1>
              <p>{lot.made}</p>
              <p className={styles.people}>
                <UsersThreeIcon size={22} weight="fill" aria-hidden />
                {people.count > 1 ? `${people.count} people in the room` : people.count ? "Only you are here" : "Entering the room"}
              </p>
              <p className={page.note} aria-live="polite">
                {part === undefined ? (
                  "Drag to turn it, double-click to look closer"
                ) : (
                  <>
                    <strong>{parts[part]!.name}</strong> {parts[part]!.note}
                  </>
                )}
              </p>
            </div>
            <ObjectViewer item={lot.item} alt={lot.title} lift={lot.item === "camera" ? 0 : 84} active={part} onActive={setPart} />
            <Crowd bidders={bidders.slice(0, 7)} leader={leader?.paddle} highlighted={highlighted} onHighlight={setPointed} onPick={(paddle) => setFollowed(followed === paddle ? undefined : paddle)} />
          </div>
          <BidPanel
            lot={{ ...lot, cents: leader?.cents ?? lot.startCents }}
            status={status}
            endsAt={endsAt}
            me={me?.paddle}
            waiting={waiting}
            message={message}
            highlighted={highlighted}
            onHighlight={setPointed}
            onBid={bid}
          >
            <p>It goes back on sale in a moment.</p>
          </BidPanel>
        </section>

        <div className={styles.columns}>
          <section>
            <h2>How the price climbed</h2>
            <p>Move along the line to see each bid. Double-click to replay it.{me && " Yellow marks are yours."}</p>
            <PriceLine bids={lot.bids} startCents={lot.startCents} stepCents={lot.stepCents} me={me?.paddle} highlighted={highlighted} onHighlight={setPointed} />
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
          <small>{status === "leading" ? "You lead" : leader ? `Paddle ${leader.paddle} leads` : "Starts at"}</small>
          <strong>{formatCents(leader?.cents ?? lot.startCents)}</strong>
        </span>
        <Clock endsAt={endsAt} closed={!lot.open} />
        <button type="button" className={`${button.button} ${button.bid}`} disabled={cannotBid} onClick={() => bid(lot.nextCents)}>
          <HandPalmIcon size={20} weight="fill" aria-hidden />
          Bid {formatCents(lot.nextCents)}
        </button>
      </div>

      {asking !== undefined && (
        <PaddleDialog
          bidCents={asking}
          onClose={() => setAsking(undefined)}
          onDone={(joined) => {
            setMe(joined);
            setAsking(undefined);
            send(asking);
          }}
        />
      )}
    </MotionConfig>
  );
}
