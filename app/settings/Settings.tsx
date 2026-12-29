"use client";

import { CameraIcon, CheckIcon, EnvelopeSimpleIcon, SignOutIcon, TrashIcon } from "@phosphor-icons/react";
import { useRef, useState, type FormEvent } from "react";
import { callAccount, shrink } from "../../components/account.ts";
import button from "../../components/button.module.css";
import { Face } from "../../components/Face.tsx";
import form from "../../components/form.module.css";
import { Page } from "../../components/Page.tsx";
import { useSaleroom } from "../../components/Saleroom.tsx";
import styles from "./settings.module.css";

function Photo() {
  const { me, renew } = useSaleroom();
  const file = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string>();

  async function change(picture: Blob | undefined) {
    setOver(false);
    setBusy(true);
    const small = picture && (await shrink(picture, 256, 256, "cover"));
    const failed = picture && !small ? "That file is not a picture this browser can read." : await callAccount("photo", small);
    setProblem(failed);
    setBusy(false);
    if (!failed) renew();
  }

  return (
    <section className={styles.card}>
      <h2>Photo</h2>
      <div className={styles.photo}>
        <button
          type="button"
          className={styles.face}
          data-over={over || undefined}
          disabled={busy}
          aria-label={`Paddle ${me!.paddle}. Choose a photo, or drop one here`}
          onClick={() => file.current!.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            const dropped = e.dataTransfer.files[0];
            if (dropped) change(dropped);
            else setOver(false);
          }}
        >
          <Face who={me!} />
          <span>
            <CameraIcon size={32} weight="fill" aria-hidden />
          </span>
        </button>
        <div>
          <p>Shown next to your name in the rooms and chats. Click the circle, or drop a picture on it.</p>
          <input ref={file} type="file" accept="image/*" hidden onChange={(e) => e.target.files![0] && change(e.target.files![0])} />
          {me!.photo && (
            <button type="button" className={button.button} disabled={busy} onClick={() => change(undefined)}>
              <TrashIcon size={20} weight="fill" aria-hidden />
              Remove photo
            </button>
          )}
          <p className={form.problem} role="alert">
            {problem}
          </p>
        </div>
      </div>
    </section>
  );
}

function Details() {
  const { me, account, setMe, ask } = useSaleroom();
  const [name, setName] = useState(me!.name);
  const [said, setSaid] = useState<{ ok: boolean; text: string }>();

  async function save(e: FormEvent) {
    e.preventDefault();
    const reply = await ask("me:rename", { name });
    if (reply.ok) setMe({ ...me!, name: name.trim() });
    setSaid(reply.ok ? { ok: true, text: "Saved. Bids and messages from before keep the old name." } : { ok: false, text: "Use up to 20 letters or numbers, starting with one of them." });
  }

  return (
    <section className={styles.card}>
      <h2>Account details</h2>
      <form onSubmit={save}>
        <label className={form.field}>
          Name
          <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={20} autoComplete="nickname" />
        </label>
        <label className={form.field}>
          Email
          <input value={account!.email} readOnly />
        </label>
        <label className={form.field}>
          Paddle
          <input value={me!.paddle} readOnly />
        </label>
        <p className={form.problem} role="alert">
          {said && !said.ok && said.text}
        </p>
        <p className={form.done} role="status">
          {said?.ok && said.text}
        </p>
        <button type="submit" className={`${button.button} ${form.main}`} disabled={name.trim() === me!.name || !name.trim()}>
          <CheckIcon size={20} weight="bold" aria-hidden />
          Save name
        </button>
      </form>
    </section>
  );
}

function Password() {
  const { account, signOut } = useSaleroom();
  const [said, setSaid] = useState<{ ok: boolean; text: string }>();
  const [sending, setSending] = useState(false);

  async function send() {
    setSending(true);
    const failed = await callAccount("link", { email: account!.email });
    setSending(false);
    setSaid(failed ? { ok: false, text: failed } : { ok: true, text: "Sent. Open the link in the mail to choose the new password." });
  }

  return (
    <section className={styles.card}>
      <h2>Password</h2>
      <p>To change it, we mail a link to {account!.email}. The new password counts from the moment you set it there, and every browser is signed out.</p>
      <p className={form.problem} role="alert">
        {said && !said.ok && said.text}
      </p>
      <p className={form.done} role="status">
        {said?.ok && said.text}
      </p>
      <button type="button" className={button.button} disabled={sending || said?.ok} onClick={send}>
        <EnvelopeSimpleIcon size={20} weight="fill" aria-hidden />
        Mail me the link
      </button>
      <button type="button" className={button.button} onClick={signOut}>
        <SignOutIcon size={20} weight="fill" aria-hidden />
        Sign out here
      </button>
    </section>
  );
}

export const Settings = () => (
  <Page title="Settings">
    <div className={styles.settings}>
      <h1>Settings</h1>
      <Photo />
      <Details />
      <Password />
    </div>
  </Page>
);
