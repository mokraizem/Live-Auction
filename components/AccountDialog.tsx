"use client";

import { EnvelopeSimpleIcon, SignInIcon, UserPlusIcon } from "@phosphor-icons/react";
import { useState, type FormEvent } from "react";
import { callAccount } from "./account.ts";
import button from "./button.module.css";
import { Dialog } from "./Dialog.tsx";
import dialog from "./Dialog.module.css";
import form from "./form.module.css";
import { useSaleroom } from "./Saleroom.tsx";

export type AccountForm = "signin" | "register" | "link";

const words = {
  signin: { title: "Sign in", button: "Sign in", icon: SignInIcon },
  register: { title: "Register", button: "Make my account", icon: UserPlusIcon },
  link: { title: "Set a new password", button: "Send me the link", icon: EnvelopeSimpleIcon },
};

export function AccountDialog({ first, onClose }: { first: AccountForm; onClose: () => void }) {
  const { me, renew } = useSaleroom();
  const [show, setShow] = useState(first);
  const [problem, setProblem] = useState<string>();
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const { title, button: go, icon: Icon } = words[show];

  function turn(to: AccountForm) {
    setShow(to);
    setProblem(undefined);
    setSent(false);
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (sending) return;
    setSending(true);
    const failed = await callAccount(show, Object.fromEntries(new FormData(e.currentTarget)));
    setSending(false);
    setProblem(failed);
    if (failed) return;
    if (show === "link") return setSent(true);
    renew();
    onClose();
  }

  return (
    <Dialog label={title} onClose={onClose}>
      <form key={show} onSubmit={submit}>
        <h2>{title}</h2>
        {show === "register" && me && <p>You keep paddle {me.paddle}, your bids and what you have won.</p>}
        {show === "link" && <p>We mail you a link. It works once, for 30 minutes.</p>}
        <label className={form.field}>
          Email
          <input data-first name="email" type="email" required maxLength={254} autoComplete="email" />
        </label>
        {show === "register" && (
          <label className={form.field}>
            Name, as the room will see it
            <input name="name" required maxLength={20} defaultValue={me?.name} autoComplete="nickname" />
          </label>
        )}
        {show !== "link" && (
          <label className={form.field}>
            Password
            <input name="password" type="password" required minLength={show === "register" ? 10 : undefined} maxLength={200} autoComplete={show === "register" ? "new-password" : "current-password"} />
            {show === "register" && <small>At least 10 characters. A short sentence is easy to remember and hard to guess.</small>}
          </label>
        )}
        <p className={form.problem} role="alert">
          {problem}
        </p>
        <p className={form.done} role="status">
          {sent && "If there is an account with that email, the link is on its way."}
        </p>
        <button type="submit" className={`${button.button} ${form.main}`} disabled={sending || sent}>
          <Icon size={20} weight="fill" aria-hidden />
          {go}
        </button>
        <div className={dialog.row}>
          <button type="button" className={button.button} onClick={() => turn(show === "signin" ? "register" : "signin")}>
            {show === "signin" ? "I have no account yet" : "I have an account"}
          </button>
          <button type="button" className={button.button} onClick={(e) => e.currentTarget.closest("dialog")!.close()}>
            Not now
          </button>
        </div>
        {show === "signin" && (
          <button type="button" className={form.link} onClick={() => turn("link")}>
            I forgot my password
          </button>
        )}
      </form>
    </Dialog>
  );
}
