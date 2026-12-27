"use client";

import { ArrowClockwiseIcon, GavelIcon } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import button from "../../components/button.module.css";
import { Clock, useSecondsLeft } from "../../components/Clock.tsx";
import { statusOf } from "../../components/LotCard.tsx";
import { ME, nextBid, top, type Lot } from "../../components/lots.ts";
import { Paddle } from "../../components/Paddle.tsx";
import { PriceRoll } from "../../components/PriceRoll.tsx";
import { Status } from "../../components/Status.tsx";
import { formatCents } from "../../lib/money.ts";
import { bidders } from "./data.ts";
import styles from "./design.module.css";

const raises = [1, 3, 5]; // times the lot's step

type Props = {
  lot: Lot;
  highlighted: number | undefined;
  onHighlight: (paddle: number | undefined) => void;
  onBid: (cents: number) => void;
  onRestart: () => void;
};

export function BidPanel({ lot, highlighted, onHighlight, onBid, onRestart }: Props) {
  const [raise, setRaise] = useState(1);
  const [typed, setTyped] = useState("");
  const left = useSecondsLeft(lot.endsAt);
  const status = statusOf(lot, left);
  const { paddle, cents } = top(lot);

  const least = nextBid(lot);
  const own = /^\d{1,7}$/.test(typed) ? Number(typed) * 100 : 0;
  const tooLow = own > 0 && own < least;
  const amount = own >= least ? own : cents + raise * lot.stepCents;

  return (
    <div className={styles.panel}>
      <div className={styles.top}>
        <Status status={status} />
        <Clock endsAt={lot.endsAt} size={26} />
      </div>
      <p className={styles.price}>
        <PriceRoll cents={cents} />
      </p>

      {status === "sold" ? (
        <div className={styles.sold}>
          <GavelIcon size={56} weight="fill" aria-hidden />
          <h2>{paddle === ME ? "It is yours" : `Sold to paddle ${paddle}`}</h2>
          <button type="button" className={button.button} onClick={onRestart}>
            <ArrowClockwiseIcon size={20} weight="bold" aria-hidden />
            Start the sale again
          </button>
        </div>
      ) : (
        <>
          <div className={styles.raises}>
            {raises.map((times) => (
              <button
                key={times}
                type="button"
                className={button.button}
                aria-pressed={!typed && raise === times}
                onClick={() => {
                  setRaise(times);
                  setTyped("");
                }}
              >
                +{formatCents(times * lot.stepCents)}
              </button>
            ))}
            <input value={typed} onChange={(e) => setTyped(e.target.value.replace(/\D/g, ""))} inputMode="numeric" maxLength={7} placeholder="Other $" aria-label="Your own amount in dollars" aria-describedby="least" />
          </div>
          <p id="least" className={styles.least} role="status">
            {tooLow && `The next bid is at least ${formatCents(least)}.`}
          </p>
          <Paddle
            number={ME}
            bidCents={amount}
            disabled={paddle === ME || tooLow}
            onBid={() => {
              onBid(amount);
              setTyped("");
            }}
          />
        </>
      )}

      <ul className={styles.bids} aria-label="Latest bids">
        <AnimatePresence initial={false} mode="popLayout">
          {lot.bids
            .slice(-3)
            .reverse()
            .map((b) => (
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
                <span className={b.paddle === ME ? styles.you : ""}>{b.paddle}</span>
                {b.paddle === ME ? "You" : `${bidders.find((d) => d.paddle === b.paddle)!.name}, demo`}
                <span>{formatCents(b.cents)}</span>
              </motion.li>
            ))}
        </AnimatePresence>
      </ul>
    </div>
  );
}
