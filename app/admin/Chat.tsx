"use client";

import { ArrowLeftIcon, CaretRightIcon, TrashIcon } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import button from "../../components/button.module.css";
import { Face } from "../../components/Face.tsx";
import { Picture } from "../../components/Picture.tsx";
import { useSaleroom } from "../../components/Saleroom.tsx";
import { useAnswer } from "../../components/useAnswer.ts";
import type { AdminChat } from "../../lib/messages.ts";
import styles from "./admin.module.css";
import { BlockButton } from "./BlockButton.tsx";
import { Sure } from "./Sure.tsx";
import { useTell } from "./Told.tsx";

const time = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });
const FRESH = 5000; // ms between two looks at all chats

export function Chat() {
  const [open, setOpen] = useState<Pick<AdminChat, "item" | "title">>();
  return open ? <Room {...open} onBack={() => setOpen(undefined)} /> : <Rooms onOpen={setOpen} />;
}

function DeleteChat({ item, title, onDone }: Pick<AdminChat, "item" | "title"> & { onDone: () => void }) {
  const { ask } = useSaleroom();
  const tell = useTell();
  return (
    <Sure
      ask="Delete all of it?"
      label={`Delete the whole chat of ${title}`}
      onSure={async () => {
        const reply = await ask("admin:clear", { item });
        if (!reply.ok) return tell("The chat could not be deleted. Try again.", true);
        onDone();
        tell(`The chat of ${title} is deleted, for everyone in the room too.`);
      }}
    >
      <TrashIcon size={20} weight="fill" aria-hidden />
      Delete chat
    </Sure>
  );
}

/** All chats from outside: how much is in them, and the last thing said. */
function Rooms({ onOpen }: { onOpen: (chat: AdminChat) => void }) {
  const [answer, again] = useAnswer("admin:chats", {});
  useEffect(() => {
    const timer = setInterval(again, FRESH);
    return () => clearInterval(timer);
  }, [again]);

  return (
    <>
      <h1>Chat</h1>
      <section className={styles.card}>
        <p>Every lot has its own chat. Open one to read it and delete single messages, or delete a whole chat here. Messages are kept for a day.</p>
        <ul className={styles.rows}>
          <AnimatePresence initial={false}>
            {answer?.chats.map((chat) => (
              <motion.li key={chat.item} layout="position" exit={{ opacity: 0, x: -40 }}>
                <button type="button" className={styles.unfold} onClick={() => onOpen(chat)}>
                  <span className={`paper ${styles.thumb}`} style={{ ["--paper" as string]: `var(--${chat.kind})` }}>
                    <Picture src={chat.picture} alt="" width={96} height={72} />
                  </span>
                  <span className={styles.main}>
                    {chat.title}
                    <small>
                      {chat.last.name}: {chat.last.text}
                    </small>
                  </span>
                  <span className={styles.count}>
                    {chat.count === 1 ? "1 message" : `${chat.count} messages`}, last at {time.format(chat.last.at)}
                  </span>
                  <CaretRightIcon size={18} weight="bold" aria-hidden />
                </button>
                <DeleteChat {...chat} onDone={again} />
              </motion.li>
            ))}
          </AnimatePresence>
          {answer && !answer.chats.length && <li>Nobody has written anything today.</li>}
        </ul>
      </section>
    </>
  );
}

/** One chat from inside. New messages come in by themselves. */
function Room({ item, title, onBack }: Pick<AdminChat, "item" | "title"> & { onBack: () => void }) {
  const { socket, connected, ask } = useSaleroom();
  const tell = useTell();
  const [answer, again, setAnswer] = useAnswer("admin:chat", { item });

  useEffect(() => {
    if (!socket || !connected) return;
    const changed = (news: { item: string }) => {
      if (news.item === item) again();
    };
    socket.on("chat:message", changed).on("chat:removed", changed).on("chat:cleared", changed);
    socket.emit("chat:join", { item }, () => {});
    return () => {
      socket.off("chat:message", changed).off("chat:removed", changed).off("chat:cleared", changed);
      if (socket.connected) socket.emit("chat:leave", { item }, () => {});
    };
  }, [socket, connected, item, again]);

  return (
    <>
      <div className={styles.head}>
        <button type="button" className={`${button.button} ${button.round}`} onClick={onBack} aria-label="Back to all chats" title="Back to all chats">
          <ArrowLeftIcon size={20} weight="bold" aria-hidden />
        </button>
        <h1 className={styles.roomName}>{title}</h1>
        {!!answer?.messages.length && <DeleteChat item={item} title={title} onDone={again} />}
      </div>
      <section className={styles.card}>
        <p>
          New messages show up here by themselves. <Link href={`/lots/${item}#talk`}>Go to the room</Link>
        </p>
        <ul className={styles.rows}>
          <AnimatePresence initial={false}>
            {answer?.messages.map((m) => (
              <motion.li key={m.id} layout="position" exit={{ opacity: 0, x: -40 }}>
                <span className={styles.face}>
                  <Face who={m} />
                </span>
                <span className={styles.main}>
                  <span className={styles.said}>{m.text}</span>
                  <small>
                    {m.name}, paddle {m.paddle}, {time.format(m.at)}
                    {m.admin && ", admin"}
                    {m.blocked && ", blocked"}
                    {m.reply && `, answering ${m.reply.name}: ${m.reply.text}`}
                  </small>
                </span>
                <button
                  type="button"
                  className={button.button}
                  aria-label={`Delete this message by ${m.name}`}
                  onClick={async () => {
                    const reply = await ask("admin:remove", { id: m.id });
                    if (!reply.ok && reply.reason !== "not-found") return tell("The message could not be deleted. Try again.", true);
                    again();
                    tell(`The message by ${m.name} is deleted.`);
                  }}
                >
                  <TrashIcon size={20} weight="fill" aria-hidden />
                  Delete
                </button>
                {m.guest && !m.admin && (
                  <BlockButton
                    who={{ id: m.guest, name: m.name, blocked: m.blocked }}
                    onDone={(blocked) => setAnswer((now) => now && { ...now, messages: now.messages.map((x) => (x.guest === m.guest ? { ...x, blocked } : x)) })}
                  />
                )}
              </motion.li>
            ))}
          </AnimatePresence>
          {answer && !answer.messages.length && <li>Nothing is written here now.</li>}
        </ul>
      </section>
    </>
  );
}
