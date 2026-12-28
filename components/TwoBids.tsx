"use client";

import { ArrowsHorizontalIcon, EqualsIcon, HourglassLowIcon, PlayIcon, ProhibitIcon, SealCheckIcon, TimerIcon, type Icon } from "@phosphor-icons/react";
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { formatCents } from "../lib/money.ts";
import { CLOSE, settle, START, STEP, type Try, type Verdict } from "../lib/settle.ts";
import button from "./button.module.css";
import styles from "./TwoBids.module.css";
import { isStill, type Scroll } from "./useScroll.ts";

const LENGTH = 1000; // ms shown
const SWEEP = 1.6; // seconds the replay takes
const RIVAL = 88;
type Tries = Record<Try["who"], Try>;
const both = (you: number, them: number, more = 0): Tries => ({ you: { who: "you", at: you, cents: START + STEP }, them: { who: "them", at: them, cents: START + STEP + more } });
const cases: { name: string; icon: Icon; tries: Tries }[] = [
  { name: "One after the other", icon: ArrowsHorizontalIcon, tries: both(300, 340) },
  { name: "Same instant", icon: EqualsIcon, tries: both(300, 300) },
  { name: "Just in time", icon: TimerIcon, tries: both(CLOSE - 40, CLOSE + 120, STEP) },
  { name: "Too late", icon: HourglassLowIcon, tries: both(CLOSE + 80, CLOSE + 180) },
];
const start = cases[0]!.tries;
const TIE = 40; // ms after a tie that the second answer is shown
const same = (a: Tries, b: Tries) => a.you.at === b.you.at && a.them.at === b.them.at && a.you.cents === b.you.cents && a.them.cents === b.them.cents;
const clamp = (at: number) => Math.min(LENGTH, Math.max(0, Math.round(at)));

function explain({ result, least, cents, tied, extends: moved, at }: Verdict, price: number) {
  if (result === "closed") return "The database clock was already past the close, so the bid is refused.";
  const order = tied ? "Both arrived in the same millisecond. The database still takes them one at a time, so this one waited. " : "";
  if (result === "too-low") return `${order}The price is ${formatCents(price)} by now and the next bid is at least ${formatCents(least)}, so ${formatCents(cents)} is refused.`;
  const late = moved && at >= CLOSE ? " The first bid had moved the close, so there was still time." : "";
  return `${order}The lot is locked, ${formatCents(cents)} beats ${formatCents(price)}, and the bid is saved.${late}`;
}

export function TwoBids({ me, scroll }: { me: number | undefined; scroll: Scroll | undefined }) {
  const [tries, setTries] = useState(start);
  const [shown, setShown] = useState(2); // how many answers the server has given in this run
  const track = useRef<HTMLDivElement>(null);
  const hand = useRef<HTMLDivElement>(null);
  const stop = useRef<() => void>(() => {});
  const panel = useRef<HTMLDivElement>(null);
  const yours = useRef(false); // you are trying things, so the scroll keeps its hands off

  useEffect(() => () => stop.current(), []);

  // On a computer the section stands still and the scroll runs the clock through the four cases. Elsewhere the first case plays once.
  useLayoutEffect(() => {
    if (!scroll || isStill()) return;
    const { gsap, ScrollTrigger } = scroll;
    const section = panel.current!.closest("section")!;
    const { position, top } = getComputedStyle(section);
    let now = -1;

    const scene = gsap.context(() => {
      if (position !== "sticky") {
        ScrollTrigger.create({ trigger: panel.current, start: "top 60%", once: true, onEnter: () => void (yours.current || run(start)) });
        return;
      }
      ScrollTrigger.create({
        trigger: section.parentElement,
        start: `top ${top}`,
        end: () => `+=${section.parentElement!.offsetHeight - section.offsetHeight}`,
        onUpdate({ progress }) {
          const at = Math.min(cases.length - 1, Math.floor(progress * cases.length));
          if (at !== now) {
            now = at;
            if (yours.current) stop.current();
            yours.current = false;
          }
          if (yours.current) return;
          // The clock takes the first 60 percent of each case, and the rest is for reading.
          const ms = Math.min(1, (progress * cases.length - at) / 0.6) * LENGTH;
          const { tries } = cases[at]!;
          setTries(tries);
          setShown(settle([tries.you, tries.them]).filter((v) => v.at + (v.tied ? TIE : 0) <= ms).length);
          gsap.set(hand.current, { xPercent: ms / 10, autoAlpha: ms < LENGTH ? 1 : 0 });
        },
        onToggle({ isActive }) {
          if (isActive || yours.current) return;
          setShown(2);
          gsap.set(hand.current, { autoAlpha: 0 });
        },
      });
    });
    return () => scene.revert();
  }, [scroll]);

  const verdicts = settle([tries.you, tries.them]);
  const names = { you: "You", them: `Paddle ${RIVAL}` };
  const winner = verdicts.findLast((v) => v.result === "counts");
  const done = shown === verdicts.length;

  function place(who: Try["who"], change: Partial<Try>) {
    stop.current();
    yours.current = true;
    setTries((all) => ({ ...all, [who]: { ...all[who], ...change } }));
  }

  /** Lets the clock run over both bids, and shows each answer as the clock reaches it. */
  async function run(now = tries) {
    stop.current();
    if (isStill()) return setShown(2);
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

  function set(change: Tries) {
    stop.current();
    yours.current = true;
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
    <div ref={panel} className={styles.panel}>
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
        <div role="group" aria-label="Cases">
          {cases.map(({ name, icon: Icon, tries: its }) => (
            <button key={name} type="button" className={button.button} aria-pressed={same(its, tries)} onClick={() => set(its)}>
              <Icon size={20} weight="bold" aria-hidden />
              {name}
            </button>
          ))}
        </div>
        <button
          type="button"
          className={button.button}
          onClick={() => {
            yours.current = true;
            run();
          }}
        >
          <PlayIcon size={18} weight="fill" aria-hidden />
          Play it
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
