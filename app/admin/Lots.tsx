"use client";

import { ImageIcon, PencilSimpleIcon, PlusIcon, TrashIcon } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { callAccount, shrink } from "../../components/account.ts";
import button from "../../components/button.module.css";
import { Dialog } from "../../components/Dialog.tsx";
import form from "../../components/form.module.css";
import { kinds } from "../../components/kinds.ts";
import { Picture } from "../../components/Picture.tsx";
import { useSaleroom } from "../../components/Saleroom.tsx";
import { useAnswer } from "../../components/useAnswer.ts";
import { KINDS, type AdminItem, type Kind } from "../../lib/messages.ts";
import { formatCents } from "../../lib/money.ts";
import styles from "./admin.module.css";
import { Sure } from "./Sure.tsx";
import { useTell } from "./Told.tsx";

const lengths = [
  [300, "5 minutes"],
  [600, "10 minutes"],
  [1800, "30 minutes"],
  [3600, "1 hour"],
  [21_600, "6 hours"],
  [86_400, "1 day"],
  [604_800, "1 week"],
] as const;

/** Add a lot, or change one. The picture stands on the paper of its kind while you choose. */
function Edit({ item, onClose }: { item: AdminItem | undefined; onClose: () => void }) {
  const { ask } = useSaleroom();
  const file = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState<Kind>(item?.kind ?? "other");
  const [picture, setPicture] = useState<{ blob: Blob; url: string }>();
  const [over, setOver] = useState(false);
  const [problem, setProblem] = useState<string>();
  const [busy, setBusy] = useState(false);
  const shown = picture?.url ?? item?.picture;

  useEffect(() => () => void (picture && URL.revokeObjectURL(picture.url)), [picture]);

  async function choose(chosen: Blob | undefined) {
    setOver(false);
    if (!chosen) return;
    const blob = await shrink(chosen, 1200, 900, "contain");
    setProblem(blob ? undefined : "That file is not a picture this browser can read.");
    if (blob) setPicture({ blob, url: URL.createObjectURL(blob) });
  }

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!shown) return setProblem("Add a picture first.");
    const data = new FormData(e.currentTarget);
    const text = (name: string) => String(data.get(name));
    setBusy(true);
    setProblem(undefined);
    const saved = await ask("admin:save", {
      slug: item?.slug ?? null,
      title: text("title"),
      kind,
      made: text("made"),
      condition: text("condition"),
      startCents: Number(text("start")) * 100,
      stepCents: Number(text("step")) * 100,
      runSeconds: Number(text("run")),
      again: data.has("again"),
    });
    let failed = saved.ok ? undefined : saved.reason === "invalid" ? "Something in here does not fit. Prices are whole dollars, up to $500,000, and a step is up to $10,000." : "The server could not save it. Try again.";
    if (saved.ok && picture) failed = await callAccount(`picture/${saved.slug}`, picture.blob);
    if (saved.ok && !failed && !item) {
      const on = await ask("admin:sale", { slug: saved.slug, on: true });
      if (!on.ok) failed = "It is saved, but could not be put on sale.";
    }
    setBusy(false);
    setProblem(failed);
    if (!failed) onClose();
  }

  return (
    <Dialog wide label={item ? `Change ${item.title}` : "Add a lot"} onClose={onClose}>
      <form onSubmit={save} className={styles.edit}>
        <h2>{item ? "Change this lot" : "Add a lot"}</h2>
        <button
          type="button"
          className={`paper ${styles.drop}`}
          style={{ ["--paper" as string]: `var(--${kind})` }}
          data-over={over || undefined}
          aria-label="Choose a picture, or drop one here"
          onClick={() => file.current!.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            choose(e.dataTransfer.files[0]);
          }}
        >
          {shown ? (
            // eslint-disable-next-line @next/next/no-img-element -- a picture that is only in this browser so far
            <img src={shown} alt="" />
          ) : (
            <span>
              <ImageIcon size={40} weight="fill" aria-hidden />
              Drop a picture here, or click. Without a background looks best
            </span>
          )}
        </button>
        <input ref={file} type="file" accept="image/*" hidden onChange={(e) => choose(e.target.files![0])} />

        <div className={styles.kinds} role="group" aria-label="Kind of object">
          {KINDS.map((k) => {
            const { name, icon: Icon } = kinds[k];
            return (
              <button key={k} type="button" aria-pressed={kind === k} title={name} aria-label={name} style={{ background: `var(--${k})` }} onClick={() => setKind(k)}>
                <Icon size={24} weight="fill" aria-hidden />
              </button>
            );
          })}
          <span>{kinds[kind].name}</span>
        </div>

        <label className={form.field}>
          What it is
          <input data-first name="title" defaultValue={item?.title} required maxLength={60} placeholder="Folding chair" />
        </label>
        <div className={styles.pair}>
          <label className={form.field}>
            Made of
            <input name="made" defaultValue={item?.made} required maxLength={60} placeholder="Beech and brass" />
          </label>
          <label className={form.field}>
            Condition
            <input name="condition" defaultValue={item?.condition} required maxLength={80} placeholder="One slat replaced" />
          </label>
        </div>
        <div className={styles.three}>
          <label className={form.field}>
            Starts at, in $
            <input name="start" type="number" min={1} max={500_000} step={1} defaultValue={item ? item.startCents / 100 : 50} required />
          </label>
          <label className={form.field}>
            Each bid adds, in $
            <input name="step" type="number" min={1} max={10_000} step={1} defaultValue={item ? item.stepCents / 100 : 5} required />
          </label>
          <label className={form.field}>
            Runs for
            <select name="run" defaultValue={item?.runSeconds ?? 600}>
              {item && !lengths.some(([s]) => s === item.runSeconds) && <option value={item.runSeconds}>{item.runSeconds / 60} minutes</option>}
              {lengths.map(([seconds, name]) => (
                <option key={seconds} value={seconds}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className={styles.check}>
          <input type="checkbox" name="again" defaultChecked={item?.again ?? false} />
          Put it back on sale after it is sold
        </label>
        <p className={form.problem} role="alert">
          {problem}
        </p>
        <div className={styles.pair}>
          <button type="submit" className={`${button.button} ${form.main}`} disabled={busy}>
            {item ? "Save changes" : "Put it on sale"}
          </button>
          <button type="button" className={button.button} onClick={(e) => e.currentTarget.closest("dialog")!.close()}>
            Cancel
          </button>
        </div>
      </form>
    </Dialog>
  );
}

export function Lots() {
  const { ask } = useSaleroom();
  const [answer, again] = useAnswer("admin:items", {});
  const [editing, setEditing] = useState<AdminItem | "new">();
  const tell = useTell();

  async function turn(item: AdminItem) {
    const reply = await ask("admin:sale", { slug: item.slug, on: !item.onSale });
    again();
    if (reply.ok) tell(item.onSale ? `${item.title} is off sale. Nobody gets it.` : `${item.title} is on sale.`);
    else tell(reply.reason === "no-picture" ? `Add a picture of the ${item.title.toLowerCase()} first.` : "That did not work. Try again.", true);
  }

  async function remove(item: AdminItem) {
    const reply = await ask("admin:delete", { slug: item.slug });
    again();
    if (reply.ok) tell(`${item.title} is deleted.`);
    else tell(`${item.title} could not be deleted. Try again.`, true);
  }

  return (
    <>
      <div className={styles.head}>
        <h1>Lots</h1>
        <button type="button" className={`${button.button} ${form.main}`} onClick={() => setEditing("new")}>
          <PlusIcon size={20} weight="bold" aria-hidden />
          Add a lot
        </button>
      </div>
      <section className={styles.card}>
        <p>Turning one off ends its sale at once, without a winner. Deleting one does that too, and takes it and its chat off the site for good. What people won stays theirs.</p>
        <ul className={styles.rows}>
          {answer?.items.map((item) => (
            <motion.li key={item.slug} layout="position" data-off={!item.onSale || undefined} onDoubleClick={(e) => !(e.target as Element).closest("button") && setEditing(item)}>
              <span className={`paper ${styles.thumb}`} style={{ ["--paper" as string]: `var(--${item.kind})` }}>
                {item.picture && <Picture src={item.picture} alt="" width={64} height={48} />}
              </span>
              <span className={styles.main}>
                {item.title}
                <small>
                  From {formatCents(item.startCents)}, {item.sold ? `sold ${item.sold === 1 ? "once" : `${item.sold} times`} in a week` : "not sold yet"}
                  {!item.again && ", sold only once"}
                </small>
              </span>
              <button type="button" className={button.button} onClick={() => setEditing(item)} aria-label={`Change ${item.title}`}>
                <PencilSimpleIcon size={20} weight="fill" aria-hidden />
                Change
              </button>
              <Sure ask="Delete it?" label={`Delete ${item.title}`} onSure={() => remove(item)}>
                <TrashIcon size={20} weight="fill" aria-hidden />
                Delete
              </Sure>
              <button type="button" role="switch" aria-checked={item.onSale} aria-label={`${item.title} is on sale`} className={styles.switch} onClick={() => turn(item)}>
                <motion.i layout transition={{ type: "spring", stiffness: 600, damping: 36 }} />
              </button>
            </motion.li>
          ))}
        </ul>
      </section>
      {editing && (
        <Edit
          item={editing === "new" ? undefined : editing}
          onClose={() => {
            setEditing(undefined);
            again();
          }}
        />
      )}
    </>
  );
}
