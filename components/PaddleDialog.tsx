"use client";

import { DiceFiveIcon, HandPalmIcon } from "@phosphor-icons/react";
import { animate, motion, useMotionValue, useMotionValueEvent, useTransform, type MotionValue } from "motion/react";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import type { Bidder } from "../lib/messages.ts";
import { formatCents } from "../lib/money.ts";
import button from "./button.module.css";
import styles from "./PaddleDialog.module.css";
import { useSaleroom } from "./Saleroom.tsx";

const GAP = 104; // px between two numbers on the wheel
const LAST = 999;
const clamp = (n: number) => Math.min(LAST, Math.max(1, n));

function Choice({ number, x, taken, chosen, onPick }: { number: number; x: MotionValue<number>; taken: boolean; chosen: boolean; onPick: () => void }) {
  // The nearer to the middle, the bigger.
  const scale = useTransform(x, (v) => 1 - 0.45 * Math.min(1, Math.abs(v + number * GAP) / GAP));
  return (
    <motion.span className={`${styles.face} ${chosen && !taken ? styles.chosen : ""} ${taken ? styles.taken : ""}`} style={{ left: number * GAP, scale }} onTap={onPick}>
      {number}
    </motion.span>
  );
}

type Props = {
  bidCents: number | undefined; // the bid that waits for it, if any
  onDone: (me: Bidder) => void;
  onClose: () => void;
};

/** Opens at the first bid. Choosing a paddle and a name is all it takes to join. */
export function PaddleDialog({ bidCents, onDone, onClose }: Props) {
  const { socket } = useSaleroom();
  const dialog = useRef<HTMLDialogElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const [taken, setTaken] = useState<Set<number>>(new Set());
  const [number, setNumber] = useState(27);
  const [name, setName] = useState("");
  const [problem, setProblem] = useState<string>();
  const [sending, setSending] = useState(false);
  const x = useMotionValue(-27 * GAP);

  useMotionValueEvent(x, "change", (v) => setNumber(clamp(Math.round(-v / GAP))));
  const turnTo = (n: number) => animate(x, -clamp(n) * GAP, { type: "spring", stiffness: 260, damping: 32 });

  function shuffle(busy = taken) {
    const free = Array.from({ length: LAST }, (_, i) => i + 1).filter((n) => !busy.has(n));
    if (free.length) turnTo(free[Math.floor(Math.random() * free.length)]!);
  }

  useEffect(() => {
    dialog.current!.showModal();
    field.current!.focus(); // autoFocus runs before the dialog is open
    socket?.emit("paddle:taken", {}, (reply) => {
      if (!reply.ok) return;
      const busy = new Set(reply.taken);
      setTaken(busy);
      if (busy.has(27)) shuffle(busy);
    });
  }, []);

  async function join(e: FormEvent) {
    e.preventDefault();
    setSending(true);
    setProblem(undefined);
    const me = { name: name.trim(), paddle: number };
    const reply = await socket!.timeout(5000).emitWithAck("guest:join", me).catch(() => undefined);
    setSending(false);
    if (reply?.ok) return onDone(me);
    if (reply?.reason === "paddle-taken") setTaken((all) => new Set(all).add(number));
    setProblem(
      reply?.reason === "paddle-taken" ? `Someone just took paddle ${number}. Pick another.`
      : reply?.reason === "slow-down" ? "Too many paddles were taken from your network today. Sign in, or come back tomorrow."
      : reply?.reason === "invalid" ? "Use 1 to 20 letters or numbers for your name."
      : reply?.reason === "has-paddle" ? "You already have a paddle in another window. Reload this page to use it."
      : "That did not go through. Try again.",
    );
  }

  function keys(e: KeyboardEvent) {
    const by = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -10, PageUp: 10 }[e.key];
    if (!by) return;
    e.preventDefault();
    turnTo(number + by);
  }

  const isTaken = taken.has(number);

  return (
    <dialog ref={dialog} className={styles.dialog} aria-labelledby="pick" onClose={onClose}>
      <form onSubmit={join}>
        <h2 id="pick">Pick your paddle</h2>
        <p>This is how the room will see you. If you win as a guest, you have 5 minutes to sign in, or it goes to the next highest bidder.</p>

        <div className={styles.wheel} role="spinbutton" tabIndex={0} aria-label="Paddle number" aria-valuenow={number} aria-valuemin={1} aria-valuemax={LAST} aria-valuetext={isTaken ? `${number}, taken` : `${number}`} onKeyDown={keys}>
          <span className={styles.handle} />
          <motion.div
            className={styles.strip}
            style={{ x }}
            drag="x"
            dragConstraints={{ left: -LAST * GAP, right: -GAP }}
            dragElastic={0.1}
            dragTransition={{ power: 0.35, timeConstant: 220, modifyTarget: (v) => Math.round(v / GAP) * GAP }}
          >
            {Array.from({ length: 9 }, (_, i) => number - 4 + i)
              .filter((n) => n >= 1 && n <= LAST)
              .map((n) => (
                <Choice key={n} number={n} x={x} taken={taken.has(n)} chosen={n === number} onPick={() => turnTo(n)} />
              ))}
          </motion.div>
        </div>
        <div className={styles.hint}>
          <span>Drag sideways, or click a number</span>
          <button type="button" className={`${button.button} ${button.round}`} onClick={() => shuffle()} aria-label="Pick a free number for me" title="Pick one for me">
            <DiceFiveIcon size={24} weight="fill" aria-hidden />
          </button>
        </div>

        <label>
          Your name
          <input ref={field} value={name} onChange={(e) => setName(e.target.value)} maxLength={20} required autoComplete="nickname" aria-describedby="join-problem" />
        </label>
        <p id="join-problem" className={styles.problem} role="alert">
          {problem}
        </p>
        <button type="submit" className={`${button.button} ${button.bid}`} disabled={isTaken || sending || !name.trim()}>
          <HandPalmIcon size={20} weight="fill" aria-hidden />
          {isTaken ? `Paddle ${number} is taken` : bidCents === undefined ? `Take paddle ${number}` : `Take paddle ${number} and bid ${formatCents(bidCents)}`}
        </button>
        <button type="button" className={button.button} onClick={() => dialog.current!.close()}>
          Just watch
        </button>
      </form>
    </dialog>
  );
}
