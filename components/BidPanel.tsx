"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState, type ReactNode } from "react";
import type { Bidder } from "../lib/messages.ts";
import { formatCents } from "../lib/money.ts";
import styles from "./BidPanel.module.css";
import button from "./button.module.css";
import { Clock } from "./Clock.tsx";
import { Paddle } from "./Paddle.tsx";
import { PriceRoll } from "./PriceRoll.tsx";
import { Stamp } from "./Stamp.tsx";
import { Status, type LotStatus } from "./Status.tsx";

const raises = [0, 2, 4]; // steps on top of the least that counts

type Props = {
  lot: { cents: number; nextCents: number; stepCents: number; bids: (Bidder & { cents: number })[] }; // newest bid first
  status: LotStatus;
  endsAt: number | undefined;
  me: number | undefined; // your paddle, once you have one
  waiting?: boolean; // a bid is on its way
  message?: string | undefined;
  highlighted: number | undefined;
  onHighlight: (paddle: number | undefined) => void;
  onBid: (cents: number) => void;
  children?: ReactNode; // shown under the result once the lot is closed
};

export function BidPanel({ lot, status, endsAt, me, waiting = false, message, highlighted, onHighlight, onBid, children }: Props) {
  const [raise, setRaise] = useState(0);
  const [typed, setTyped] = useState("");
  const leader = lot.bids[0];
  const closed = status === "sold" || status === "unsold";

  const own = /^\d{1,6}$/.test(typed) ? Number(typed) * 100 : 0;
  const tooLow = own > 0 && own < lot.nextCents;
  const amount = own >= lot.nextCents ? own : lot.nextCents + raise * lot.stepCents;

  return (
    <div className={styles.panel}>
      <div className={styles.top}>
        <Status status={status} />
        <Clock endsAt={endsAt} size={26} closed={closed} />
      </div>
      <p className={styles.price}>
        <PriceRoll cents={lot.cents} />
        {!leader && <small>starting price</small>}
      </p>

      {closed ? (
        <div className={styles.sold}>
          <Stamp text={leader ? "Sold" : "Not sold"} yours={leader !== undefined && leader.paddle === me} />
          <h2>{!leader ? "No bids this time" : leader.paddle === me ? "It is yours" : `Sold to paddle ${leader.paddle}`}</h2>
          {children}
        </div>
      ) : (
        <>
          <div className={styles.raises}>
            {raises.map((steps) => (
              <button
                key={steps}
                type="button"
                className={button.button}
                aria-pressed={!typed && raise === steps}
                onClick={() => {
                  setRaise(steps);
                  setTyped("");
                }}
              >
                {leader ? `+${formatCents((steps + 1) * lot.stepCents)}` : formatCents(lot.nextCents + steps * lot.stepCents)}
              </button>
            ))}
            <input value={typed} onChange={(e) => setTyped(e.target.value.replace(/\D/g, ""))} inputMode="numeric" maxLength={6} placeholder="Other $" aria-label="Your own amount in dollars" aria-describedby="least" />
          </div>
          <p id="least" className={styles.least} role="status">
            {tooLow ? `The next bid is at least ${formatCents(lot.nextCents)}.` : message}
          </p>
          <Paddle
            number={me}
            bidCents={amount}
            disabled={status === "leading" || status === "offline" || tooLow || waiting}
            reason={status === "offline" ? "Waiting for the connection" : waiting ? "Sending your bid" : tooLow ? "That amount is too low" : "You hold the top bid"}
            onBid={() => {
              onBid(amount);
              setTyped("");
            }}
          />
        </>
      )}

      <ul className={styles.bids} aria-label="Latest bids">
        <AnimatePresence initial={false} mode="popLayout">
          {lot.bids.slice(0, 3).map((b) => (
            <motion.li
              key={b.cents}
              layout
              initial={{ opacity: 0, y: -24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              data-on={highlighted === b.paddle || undefined}
              onPointerEnter={() => onHighlight(b.paddle)}
              onPointerLeave={() => onHighlight(undefined)}
            >
              <span className={b.paddle === me ? styles.you : ""}>{b.paddle}</span>
              {b.paddle === me ? "You" : b.name}
              <span>{formatCents(b.cents)}</span>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </div>
  );
}
