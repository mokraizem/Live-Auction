"use client";

import { ProhibitIcon, TrashIcon } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import button from "../../components/button.module.css";
import { Face } from "../../components/Face.tsx";
import { useSaleroom } from "../../components/Saleroom.tsx";
import { useAnswer } from "../../components/useAnswer.ts";
import styles from "./admin.module.css";

const time = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });

/** The last messages of all rooms together, newest first. */
export function Chat() {
  const { ask } = useSaleroom();
  const [answer, again] = useAnswer("admin:chat", {});

  return (
    <>
      <div className={styles.head}>
        <h1>Chat</h1>
        <button type="button" className={button.button} onClick={again}>
          Look for new ones
        </button>
      </div>
      <section className={styles.card}>
        <p>The latest from every room. Messages are kept for a day.</p>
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
                    {m.name}, {time.format(m.at)}, <Link href={`/lots/${m.item}#talk`}>{m.title}</Link>
                  </small>
                </span>
                <button
                  type="button"
                  className={button.button}
                  aria-label={`Remove this message by ${m.name}`}
                  onClick={async () => {
                    await ask("admin:remove", { id: m.id });
                    again();
                  }}
                >
                  <TrashIcon size={20} weight="fill" aria-hidden />
                  Remove
                </button>
                {m.guest && (
                  <button type="button" className={`${button.button} ${button.round}`} aria-label={`Block ${m.name}`} title={`Block ${m.name}`} onClick={() => ask("admin:block", { id: m.guest!, on: true })}>
                    <ProhibitIcon size={20} weight="bold" aria-hidden />
                  </button>
                )}
              </motion.li>
            ))}
          </AnimatePresence>
          {answer && !answer.messages.length && <li>Nobody has written anything today.</li>}
        </ul>
      </section>
    </>
  );
}
