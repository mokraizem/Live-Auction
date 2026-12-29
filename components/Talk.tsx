"use client";

import { ArrowBendUpLeftIcon, ArrowDownIcon, ChatCircleDotsIcon, EyeIcon, FireIcon, HandPalmIcon, HandsClappingIcon, HeartIcon, PaperPlaneRightIcon, SmileyIcon, StarIcon, TrashIcon, XIcon, type Icon } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { REACTIONS, type Bid, type Bidder, type ChatMessage, type Reaction, type Refusal } from "../lib/messages.ts";
import { formatCents } from "../lib/money.ts";
import button from "./button.module.css";
import { Face } from "./Face.tsx";
import styles from "./Talk.module.css";
import { useSaleroom } from "./Saleroom.tsx";
import type { useChat } from "./useChat.ts";

const looks: Record<Reaction, { name: string; icon: Icon }> = {
  heart: { name: "Love it", icon: HeartIcon },
  clap: { name: "Well done", icon: HandsClappingIcon },
  laugh: { name: "Funny", icon: SmileyIcon },
  fire: { name: "Hot", icon: FireIcon },
  wow: { name: "Wow", icon: StarIcon },
};

const LONGEST = 280;
const TOGETHER = 120_000; // messages by one person within this many ms stand under one name
const time = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });

const problems: Partial<Record<Refusal | "no-answer", string>> = {
  "slow-down": "That was a lot at once. Wait two seconds and send it again.",
  "signed-out": "Your session ended. Reload the page to join again.",
  invalid: "The server did not accept that text. Take out any unusual characters.",
  "no-answer": "No answer from the server. Try again when the connection is back.",
};

type Props = {
  chat: ReturnType<typeof useChat>;
  bids: Bid[]; // shown between the messages
  bidders: Bidder[]; // here with a paddle, you left out
  demo: Bidder[]; // listed with the rest, but not counted as people
  count: number; // everyone here
  leader: number | undefined;
  me: Bidder | null;
  connected: boolean;
  followed: number | undefined;
  onFollow: (paddle: number) => void;
  onJoin: () => void;
};

/** Who is in this lot's room, and what they say to each other. */
export function Talk({ chat, bids, bidders, demo, count, leader, me, connected, followed, onFollow, onJoin }: Props) {
  const { account, ask } = useSaleroom();
  const [text, setText] = useState("");
  const [answering, setAnswering] = useState<ChatMessage>();
  const [open, setOpen] = useState<string>(); // the message whose buttons a tap has opened
  const [problem, setProblem] = useState<string>();
  const [sending, setSending] = useState(false);
  const [behind, setBehind] = useState(false); // scrolled up while something new came in
  const list = useRef<HTMLUListElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const atEnd = useRef(true);

  const people = me ? [me, ...bidders] : bidders;
  const watchers = Math.max(0, count - people.length);
  const lines = [...chat.messages, ...bids].sort((a, b) => a.at - b.at);
  const last = lines.at(-1)?.at;

  useLayoutEffect(() => {
    const box = list.current!;
    if (atEnd.current) box.scrollTop = box.scrollHeight;
    else setBehind(true);
  }, [last]);

  function toEnd() {
    list.current!.scrollTo({ top: list.current!.scrollHeight, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!text.trim() || sending) return;
    setSending(true);
    setProblem(undefined);
    const refused = await chat.send(text, answering?.id ?? null);
    setSending(false);
    if (refused) return setProblem(problems[refused] ?? "That did not go through. Try again.");
    setText("");
    setAnswering(undefined);
    atEnd.current = true;
    toEnd();
  }

  function react(message: ChatMessage, reaction: Reaction) {
    if (!me) return onJoin();
    chat.react(message.id, reaction, !message.reactions[reaction]?.includes(me.paddle));
  }

  function answer(message: ChatMessage) {
    if (!me) return onJoin();
    setAnswering(message);
    setOpen(undefined);
    field.current!.focus();
  }

  return (
    <section id="talk" className={styles.talk}>
      <div className={styles.chat}>
        <h2>Room chat</h2>
        <ul
          ref={list}
          className={styles.lines}
          aria-live="polite" // role="log" would take away the list
          aria-label="Chat and bids"
          tabIndex={0}
          onScroll={(e) => {
            const { scrollHeight, scrollTop, clientHeight } = e.currentTarget;
            atEnd.current = scrollHeight - scrollTop - clientHeight < 40;
            if (atEnd.current) setBehind(false);
          }}
        >
          {!lines.length && (
            <li className={styles.quiet}>
              <ChatCircleDotsIcon size={32} weight="fill" aria-hidden />
              Nobody has said anything yet. Ask about the object, or say hello.
            </li>
          )}
          {lines.map((line, i) => {
            const mine = line.paddle === me?.paddle;
            const faded = followed !== undefined && followed !== line.paddle;
            if (!("id" in line)) {
              return (
                <li key={line.cents} className={styles.bid} data-faded={faded || undefined}>
                  <HandPalmIcon size={16} weight="fill" aria-hidden />
                  {mine ? "You" : line.name} bid {formatCents(line.cents)}
                </li>
              );
            }
            const before = lines[i - 1];
            const same = !line.reply && before !== undefined && "id" in before && before.paddle === line.paddle && line.at - before.at < TOGETHER;
            return (
              <motion.li
                key={line.id}
                className={styles.message}
                data-same={same || undefined}
                data-faded={faded || undefined}
                data-open={open === line.id || undefined}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                onClick={(e) => !(e.target as Element).closest("button") && setOpen(open === line.id ? undefined : line.id)}
                onMouseDown={(e) => e.detail > 1 && e.preventDefault()} // a double click would select the text
                onDoubleClick={(e) => !(e.target as Element).closest("button") && react(line, "heart")}
              >
                {!same && (
                  <button type="button" className={`${styles.face} ${mine ? styles.you : ""}`} onClick={() => onFollow(line.paddle)} aria-label={`Follow ${line.name}, paddle ${line.paddle}`}>
                    <Face who={mine && me ? me : line} />
                  </button>
                )}
                <div className={styles.body}>
                  {!same && (
                    <p className={styles.by}>
                      <strong>{mine ? "You" : line.name}</strong>
                      <time suppressHydrationWarning>{time.format(line.at)}</time>
                    </p>
                  )}
                  {line.reply && (
                    <p className={styles.quote}>
                      <ArrowBendUpLeftIcon size={16} weight="bold" aria-hidden />
                      <span>
                        <strong>{line.reply.paddle === me?.paddle ? "You" : line.reply.name}</strong> {line.reply.text}
                      </span>
                    </p>
                  )}
                  <p className={styles.text}>{line.text}</p>
                  <div className={styles.given}>
                    <AnimatePresence initial={false}>
                      {REACTIONS.filter((r) => line.reactions[r]?.length).map((r) => {
                        const { name, icon: Look } = looks[r];
                        const from = line.reactions[r]!;
                        const yours = !!me && from.includes(me.paddle);
                        return (
                          <motion.button
                            key={r}
                            type="button"
                            initial={{ scale: 0 }}
                            animate={{ scale: 1 }}
                            exit={{ scale: 0 }}
                            transition={{ type: "spring", stiffness: 600, damping: 24 }}
                            className={yours ? styles.yours : ""}
                            aria-pressed={yours}
                            aria-label={`${name}, ${from.length}`}
                            title={`${name}: paddle ${from.join(", ")}`}
                            onClick={() => react(line, r)}
                          >
                            <Look size={18} weight="fill" aria-hidden />
                            {from.length}
                          </motion.button>
                        );
                      })}
                    </AnimatePresence>
                  </div>
                </div>
                <div className={styles.tools}>
                  {REACTIONS.map((r) => {
                    const { name, icon: Look } = looks[r];
                    return (
                      <button key={r} type="button" aria-label={`${name}, to ${line.name}`} title={name} onClick={() => react(line, r)}>
                        <Look size={20} weight="fill" aria-hidden />
                      </button>
                    );
                  })}
                  {account?.admin && (
                    <button type="button" aria-label={`Remove this message by ${line.name}`} title="Remove" onClick={() => ask("admin:remove", { id: line.id })}>
                      <TrashIcon size={20} weight="bold" aria-hidden />
                    </button>
                  )}
                  <button type="button" aria-label={`Answer ${line.name}`} title="Answer" onClick={() => answer(line)}>
                    <ArrowBendUpLeftIcon size={20} weight="bold" aria-hidden />
                  </button>
                </div>
              </motion.li>
            );
          })}
        </ul>
        {behind && (
          <button type="button" className={`${button.button} ${styles.newer}`} onClick={toEnd}>
            <ArrowDownIcon size={18} weight="bold" aria-hidden />
            New in the chat
          </button>
        )}

        {me ? (
          <form onSubmit={submit}>
            {answering && (
              <p className={styles.quote}>
                <ArrowBendUpLeftIcon size={16} weight="bold" aria-hidden />
                <span>
                  <strong>{answering.name}</strong> {answering.text}
                </span>
                <button type="button" onClick={() => setAnswering(undefined)} aria-label="Do not answer this message">
                  <XIcon size={16} weight="bold" aria-hidden />
                </button>
              </p>
            )}
            <div className={styles.write}>
              <input ref={field} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Escape" && setAnswering(undefined)} maxLength={LONGEST} placeholder={connected ? "Write to the room" : "Waiting for the connection"} aria-label="Your message" aria-describedby="chat-problem" autoComplete="off" />
              {text.length > LONGEST - 60 && <span>{LONGEST - text.length}</span>}
              <button type="submit" className={`${button.button} ${button.round} ${styles.send}`} disabled={!connected || sending || !text.trim()} aria-label="Send" title="Send">
                <PaperPlaneRightIcon size={22} weight="fill" aria-hidden />
              </button>
            </div>
            <p id="chat-problem" className={styles.problem} role="alert">
              {problem}
            </p>
          </form>
        ) : (
          <button type="button" className={`${button.button} ${button.bid}`} disabled={!connected} onClick={onJoin}>
            <ChatCircleDotsIcon size={20} weight="fill" aria-hidden />
            Pick a paddle to join the chat
          </button>
        )}
      </div>

      <div className={styles.here}>
        <h2>{count === 1 ? "1 person here" : `${count} people here`}</h2>
        <ul>
          <AnimatePresence initial={false}>
            {[...people, ...demo].map(({ paddle, name, photo }) => (
              <motion.li key={paddle} layout initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 24 }}>
                <button type="button" aria-pressed={followed === paddle} onClick={() => onFollow(paddle)} title={`Follow ${name}'s bids and messages`}>
                  <span className={`${styles.face} ${paddle === me?.paddle ? styles.you : ""}`}><Face who={{ paddle, ...(photo && { photo }) }} /></span>
                  <span className={styles.person}>
                    {name}
                    {paddle === me?.paddle && <small>You</small>}
                  </span>
                  {leader === paddle && (
                    <span className={styles.leads}>
                      <HandPalmIcon size={18} weight="fill" aria-hidden />
                      Leads
                    </span>
                  )}
                </button>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
        {watchers > 0 && (
          <p>
            <EyeIcon size={20} weight="fill" aria-hidden />
            {people.length ? `${watchers} more, just watching` : watchers === 1 ? "Watching, no paddle yet" : `${watchers} watching, no paddles yet`}
          </p>
        )}
      </div>
    </section>
  );
}
