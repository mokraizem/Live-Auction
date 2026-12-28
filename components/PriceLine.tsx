"use client";

import { animate } from "animejs/animation";
import { PlayIcon } from "@phosphor-icons/react";
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { Bid } from "../lib/messages.ts";
import { formatCents } from "../lib/money.ts";
import button from "./button.module.css";
import styles from "./PriceLine.module.css";

const HEIGHT = 270;
const LEFT = 58; // room for the price labels
const RIGHT = 70; // room for the last price
const TOP = 36;
const BOTTOM = 34;

/** About four round prices between two amounts. */
export function ticks(low: number, high: number) {
  const rough = (high - low) / 3;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].map((n) => n * power).find((n) => n >= rough)!;
  const list = [];
  for (let v = Math.ceil(low / step) * step; v <= high; v += step) list.push(v);
  return list;
}

const ago = (ms: number) => {
  const s = Math.round(ms / 1000);
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`;
};

type Props = {
  bids: Bid[]; // newest first
  startCents: number;
  stepCents: number;
  me: number | undefined;
  highlighted: number | undefined;
  onHighlight: (paddle: number | undefined) => void;
};

export function PriceLine({ bids, startCents, stepCents, me, highlighted, onHighlight }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const line = useRef<SVGPathElement>(null);
  const [width, setWidth] = useState(740);
  const [at, setAt] = useState<number>(); // the bid being looked at, counted from the first

  useLayoutEffect(() => {
    setWidth(box.current!.clientWidth); // Safari can be seconds late with the first report
    const watch = new ResizeObserver(([entry]) => setWidth(entry!.contentRect.width));
    watch.observe(box.current!);
    return () => watch.disconnect();
  }, []);

  // The line draws itself once, when it first comes into view.
  const empty = !bids.length;
  useEffect(() => {
    if (empty) return;
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (!entry!.isIntersecting) return;
        seen.disconnect();
        replay();
      },
      { threshold: 0.6 },
    );
    seen.observe(box.current!);
    return () => seen.disconnect();
  }, [empty]);

  function replay() {
    const path = line.current;
    if (!path || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    path.style.strokeDasharray = "1";
    animate(path, { strokeDashoffset: [1, 0], duration: 1800, ease: "inOutQuad", onComplete: () => path.style.removeProperty("stroke-dasharray") });
  }

  if (empty) {
    return (
      <div ref={box} className={styles.empty}>
        No bids yet. The first one starts the line at {formatCents(startCents)}.
      </div>
    );
  }

  const list = bids.toReversed();
  const from = list[0]!.at;
  const length = Math.max(list.at(-1)!.at - from, 1000);
  const low = list[0]!.cents;
  const high = Math.max(list.at(-1)!.cents, low + 3 * stepCents);
  const x = (time: number) => LEFT + ((time - from) / length) * (width - LEFT - RIGHT);
  const y = (cents: number) => HEIGHT - BOTTOM - ((cents - low) / (high - low)) * (HEIGHT - TOP - BOTTOM);
  const path = list.map((b, i) => (i ? `H${x(b.at)}V${y(b.cents)}` : `M${x(b.at)} ${y(b.cents)}`)).join("");
  const seen = at === undefined ? undefined : list[Math.min(at, list.length - 1)];
  const last = list.at(-1)!;

  function look(index: number | undefined) {
    setAt(index);
    onHighlight(index === undefined ? undefined : list[index]?.paddle);
  }

  function point(e: PointerEvent<SVGSVGElement>) {
    const mouse = e.clientX - e.currentTarget.getBoundingClientRect().left;
    const gaps = list.map((b) => Math.abs(x(b.at) - mouse));
    look(gaps.indexOf(Math.min(...gaps)));
  }

  function step(e: KeyboardEvent) {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!by) return;
    e.preventDefault();
    look(Math.min(list.length - 1, Math.max(0, (at ?? (by > 0 ? -1 : list.length)) + by)));
  }

  return (
    <div ref={box} className={styles.line}>
      <svg
        width={width}
        height={HEIGHT}
        role="application"
        tabIndex={0}
        aria-label={`The price went from ${formatCents(low)} to ${formatCents(last.cents)} in ${list.length} bids. Use the left and right arrow keys to go through them.`}
        onPointerMove={point}
        onPointerDown={point}
        onPointerLeave={() => look(undefined)}
        onBlur={() => look(undefined)}
        onDoubleClick={replay}
        onKeyDown={step}
      >
        {ticks(low, high).map((cents) => (
          <g key={cents}>
            <line x1={LEFT} x2={width} y1={y(cents)} y2={y(cents)} className={styles.grid} />
            <text x={0} y={y(cents) + 5}>
              {formatCents(cents)}
            </text>
          </g>
        ))}
        <text x={LEFT} y={HEIGHT - 6}>
          First bid
        </text>
        {list.length > 1 && (
          <text x={x(last.at)} y={HEIGHT - 6} textAnchor="end">
            {ago(last.at - from)} later
          </text>
        )}
        <path ref={line} d={path} pathLength={1} className={styles.path} />
        {list.map(
          (b) =>
            (b.paddle === me || b.paddle === highlighted) && (
              <circle key={b.cents} cx={x(b.at)} cy={y(b.cents)} r={7} className={b.paddle === me ? styles.mine : styles.theirs} />
            ),
        )}
        <circle cx={x(last.at)} cy={y(last.cents)} r={5} className={styles.end} />
        <text x={x(last.at) + 12} y={y(last.cents) - 10} className={styles.now}>
          {formatCents(last.cents)}
        </text>
        {seen && <line x1={x(seen.at)} x2={x(seen.at)} y1={TOP - 10} y2={HEIGHT - BOTTOM} className={styles.cursor} />}
      </svg>
      {seen && (
        <p className={styles.tip} role="status" style={{ left: Math.min(Math.max(x(seen.at), 90), width - 90) }}>
          <strong>{formatCents(seen.cents)}</strong> {seen.paddle === me ? "you" : `${seen.name}, paddle ${seen.paddle}`}
        </p>
      )}
      <div className={styles.below}>
        <button type="button" className={button.button} onClick={replay} disabled={list.length < 2}>
          <PlayIcon size={18} weight="fill" aria-hidden />
          Replay
        </button>
        <details>
          <summary>All bids</summary>
          <table>
            <thead>
              <tr>
                <th>Price</th>
                <th>Paddle</th>
                <th>Name</th>
                <th>After</th>
              </tr>
            </thead>
            <tbody>
              {bids.map((b) => (
                <tr key={b.cents}>
                  <td>{formatCents(b.cents)}</td>
                  <td>{b.paddle}</td>
                  <td>{b.paddle === me ? "You" : b.name}</td>
                  <td>{ago(b.at - from)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </div>
    </div>
  );
}
