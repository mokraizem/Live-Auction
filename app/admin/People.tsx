"use client";

import { CaretDownIcon, LockOpenIcon, ProhibitIcon } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { useDeferredValue, useState } from "react";
import button from "../../components/button.module.css";
import { Face } from "../../components/Face.tsx";
import form from "../../components/form.module.css";
import { Picture } from "../../components/Picture.tsx";
import { useSaleroom } from "../../components/Saleroom.tsx";
import { useAnswer } from "../../components/useAnswer.ts";
import type { Person } from "../../lib/messages.ts";
import { formatCents } from "../../lib/money.ts";
import styles from "./admin.module.css";

const day = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

/** What one person has won, and what they bid last. */
function Details({ person }: { person: Person }) {
  const [answer] = useAnswer("admin:person", { id: person.id });
  if (!answer) return <p className={styles.details}>One moment.</p>;
  return (
    <motion.div className={styles.details} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}>
      <div>
        <h3>Items</h3>
        {answer.items.length ? (
          <ul className={styles.owned}>
            {answer.items.map((item) => (
              <li key={item.lot} title={`${item.title}, ${day.format(item.at)}`}>
                <span className="paper" style={{ ["--paper" as string]: `var(--${item.kind})` }}>
                  <Picture src={item.picture} alt={item.title} width={96} height={72} />
                </span>
                {formatCents(item.cents)}
              </li>
            ))}
          </ul>
        ) : (
          <p>Has not won anything.</p>
        )}
      </div>
      <div>
        <h3>Latest bids</h3>
        {answer.bids.length ? (
          <ul className={styles.bids}>
            {answer.bids.slice(0, 8).map((bid) => (
              <li key={bid.at}>
                <span>{bid.title}</span>
                <strong>{formatCents(bid.cents)}</strong>
                <time>{day.format(bid.at)}</time>
              </li>
            ))}
          </ul>
        ) : (
          <p>Has not bid.</p>
        )}
      </div>
    </motion.div>
  );
}

export function People() {
  const { ask } = useSaleroom();
  const [search, setSearch] = useState("");
  const [answer, again] = useAnswer("admin:people", { search: useDeferredValue(search) });
  const [open, setOpen] = useState<string>();

  return (
    <>
      <div className={styles.head}>
        <h1>People</h1>
        <input type="search" className={form.search} value={search} onChange={(e) => setSearch(e.target.value)} maxLength={100} placeholder="Name, email or paddle" aria-label="Search people by name, email or paddle" />
      </div>
      <section className={styles.card}>
        <p>Someone who is blocked is cut off at once and cannot sign in, bid or chat. What they won stays theirs.</p>
        <ul className={styles.rows}>
          {answer?.people.map((person) => (
            <li key={person.id} className={styles.person} data-off={person.blocked || undefined}>
              <button type="button" className={styles.unfold} aria-expanded={open === person.id} onClick={() => setOpen(open === person.id ? undefined : person.id)}>
                <span className={styles.face} data-online={person.online || undefined}>
                  <Face who={person} />
                </span>
                <span className={styles.main}>
                  {person.name}
                  <small>
                    {person.email ?? "Guest"}, paddle {person.paddle}
                    {person.online && ", online"}
                    {person.admin && ", admin"}
                    {person.blocked && ", blocked"}
                  </small>
                </span>
                <span className={styles.count}>
                  {person.bids === 1 ? "1 bid" : `${person.bids} bids`}, {person.won} won
                </span>
                <CaretDownIcon size={18} weight="bold" aria-hidden />
              </button>
              {!person.admin && (
                <button
                  type="button"
                  className={button.button}
                  aria-label={`${person.blocked ? "Unblock" : "Block"} ${person.name}`}
                  onClick={async () => {
                    await ask("admin:block", { id: person.id, on: !person.blocked });
                    again();
                  }}
                >
                  {person.blocked ? <LockOpenIcon size={20} weight="fill" aria-hidden /> : <ProhibitIcon size={20} weight="bold" aria-hidden />}
                  {person.blocked ? "Unblock" : "Block"}
                </button>
              )}
              {open === person.id && <Details person={person} />}
            </li>
          ))}
          {answer && !answer.people.length && <li>Nobody fits that search.</li>}
        </ul>
      </section>
    </>
  );
}
