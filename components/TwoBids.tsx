"use client";

import { ArrowClockwiseIcon, EqualsIcon, PlayIcon, ProhibitIcon, SealCheckIcon } from "@phosphor-icons/react";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { formatCents } from "../lib/money.ts";
import { CLOSE, settle, START, STEP, type Try, type Verdict } from "../lib/settle.ts";
import button from "./button.module.css";
import styles from "./TwoBids.module.css";

const LENGTH = 1000; // ms shown
const SWEEP = 1.6; // seconds the replay takes
const RIVAL = 88;
const start: Record<Try["who"], Try> = {
  you: { who: "you", at: 300, cents: START + STEP },
  them: { who: "them", at: 340, cents: START + STEP },
};
const clamp = (at: number) => Math.min(LENGTH, Math.max(0, Math.round(at)));

function explain({ result, least, cents, tied, extends: moved, at }: Verdict, price: number) {
  if (result === "closed") return "The database clock was already past the close, so the bid is refused.";
  const order = tied ? "Both arrived in the same millisecond. The database still takes them one at a time, so this one waited. " : "";
  if (result === "too-low") return `${order}The price is ${formatCents(price)} by now and the next bid is at least ${formatCents(least)}, so ${formatCents(cents)} is refused.`;
  const late = moved && at >= CLOSE ? " The first bid had moved the close, so there was still time." : "";
  return `${order}The lot is locked, ${formatCents(cents)} beats ${formatCents(price)}, and the bid is saved.${late}`;
}

export function TwoBids({ me }: { me: number | undefined }) {
  const [tries, setTries] = useState(start);
  const [shown, setShown] = useState(2); // how many answers the server has given in this run
  const [touched, setTouched] = useState(false);
  const track = useRef<HTMLDivElement>(null);
  const hand = useRef<HTMLDivElement>(null);
  const stop = useRef<() => void>(() => {});

  useEffect(() => () => stop.current(), []);

  const verdicts = settle([tries.you, tries.them]);
  const names = { you: "You", them: `Paddle ${RIVAL}` };
  const winner = verdicts.findLast((v) => v.result === "counts");
  const done = shown === verdicts.length;

  function place(who: Try["who"], change: Partial<Try>) {
    stop.current();
    setTouched(true);
    setTries((all) => ({ ...all, [who]: { ...all[who], ...change } }));
  }

  /** Lets the clock run over both bids, and shows each answer as the clock reaches it. */
  async function run(now = tries) {
    stop.current();
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return setShown(2);
    setShown(0);
    let stopped = false;
    stop.current = () => {
      stopped = true;
    };
    const { gsap } = await import("gsap");
    if (stopped) return;
    const sweep = gsap.timeline({ onComplete: () => setShown(2) });
    sweep.fromTo(hand.current, { xPercent: 0, autoAlpha: 1 }, { xPercent: 100, duration: SWEEP, ease: "none" });
    settle([now.you, now.them]).forEach((v, i) => {
      const at = (v.at / LENGTH) * SWEEP + (v.tied ? 0.25 : 0);
      sweep.call(() => setShown(i + 1), [], at);
      sweep.fromTo(`[data-try="${v.who}"]`, { scale: 1 }, { scale: 1.25, duration: 0.12, yoyo: true, repeat: 1 }, at);
    });
    sweep.to(hand.current, { autoAlpha: 0, duration: 0.2 });
    stop.current = () => {
      sweep.progress(1).kill();
      setShown(2);
    };
  }

  function set(change: Record<Try["who"], Try>) {
    stop.current();
    setTouched(true);
    setTries(change);
    run(change);
  }

  const timeUnder = (e: PointerEvent) => {
    const box = track.current!.getBoundingClientRect();
    return clamp(((e.clientX - box.left) / box.width) * LENGTH);
  };

  function lane(who: Try["who"]) {
    const { at, cents } = tries[who];
    const i = verdicts.findIndex((v) => v.who === who);
    const result = i < shown ? verdicts[i]!.result : undefined;
    return (
      <div className={styles.lane}>
        <div className={styles.who}>
          <strong>{names[who]}</strong>
          <button type="button" className={button.button} title="Click to bid more" aria-label={`${names[who]}: bid ${formatCents(cents)}. Click to change the amount`} onClick={() => place(who, { cents: cents === START + 3 * STEP ? START + STEP : cents + STEP })}>
            {formatCents(cents)}
          </button>
        </div>
        <div className={styles.track}>
          <button
            type="button"
            role="slider"
            data-try={who}
            data-result={result}
            className={`${styles.paddle} ${who === "you" ? styles.you : ""}`}
            style={{ left: `${(at / LENGTH) * 100}%` }}
            aria-label={`${names[who]}: when the bid arrives`}
            aria-valuemin={0}
            aria-valuemax={LENGTH}
            aria-valuenow={at}
            aria-valuetext={`${at} milliseconds`}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              place(who, {});
            }}
            onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && place(who, { at: timeUnder(e) })}
            onPointerUp={() => run()}
            onKeyDown={(e: KeyboardEvent) => {
              const by = { ArrowLeft: -10, ArrowRight: 10 }[e.key];
              if (!by) return;
              e.preventDefault();
              place(who, { at: clamp(at + by) });
            }}
          >
            {who === "you" ? (me ?? "You") : RIVAL}
            <span>{at} ms</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.panel}>
      <div className={styles.lanes} onDoubleClick={(e) => !(e.target as Element).closest("button") && set(start)}>
        {lane("you")}
        {lane("them")}
        <div ref={track} className={styles.time} aria-hidden="true">
          <div className={styles.late} style={{ left: `${(CLOSE / LENGTH) * 100}%` }}>
            <span>The lot closes</span>
          </div>
          <div className={styles.sweep}>
            <div ref={hand} className={styles.hand} />
          </div>
        </div>
      </div>

      <div className={styles.buttons}>
        <button type="button" className={button.button} onClick={() => run()}>
          <PlayIcon size={18} weight="fill" aria-hidden />
          Play it
        </button>
        <button type="button" className={button.button} onClick={() => set({ ...tries, them: { ...tries.them, at: tries.you.at } })}>
          <EqualsIcon size={20} weight="bold" aria-hidden />
          Same instant
        </button>
        <button type="button" className={button.button} disabled={!touched} onClick={() => set(start)}>
          <ArrowClockwiseIcon size={20} weight="bold" aria-hidden />
          Start over
        </button>
      </div>

      <ol className={styles.answers}>
        {verdicts.map((v, i) => {
          const before = verdicts.slice(0, i).findLast((b) => b.result === "counts")?.cents ?? START;
          const Icon = v.result === "counts" ? SealCheckIcon : ProhibitIcon;
          return (
            <li key={i} data-result={v.result} className={i < shown ? "" : styles.pending}>
              <Icon size={28} weight="fill" aria-hidden />
              <div>
                <h3>
                  {names[v.who]}: {v.result === "counts" ? "accepted" : "refused"}
                </h3>
                <p>{explain(v, before)}</p>
              </div>
            </li>
          );
        })}
      </ol>
      <p className={styles.end} role="status">
        {!done ? "The server is deciding" : winner ? `${winner.who === "you" ? "You lead" : `Paddle ${RIVAL} leads`} at ${formatCents(winner.cents)}, and the lot stays open for 15 more seconds.` : `The lot closed at ${formatCents(START)}. Both bids came too late.`}
      </p>
    </div>
  );
}
