"use client";

import { CheckIcon, EnvelopeSimpleIcon, KeyIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { callAccount } from "../../components/account.ts";
import button from "../../components/button.module.css";
import form from "../../components/form.module.css";
import { Header } from "../../components/Header.tsx";
import page from "../../components/page.module.css";
import { useSaleroom } from "../../components/Saleroom.tsx";
import { useSite } from "../../components/Site.tsx";

/** Where the mailed link leads. The secret is behind the #, and leaves the address bar as soon as it is read. */
export function NewPassword() {
  const { renew } = useSaleroom();
  const { openAccount } = useSite();
  const secret = useRef("");
  const [state, setState] = useState<"checking" | "ready" | "old" | "done">("checking");
  const [problem, setProblem] = useState<string>();

  useEffect(() => {
    if (location.hash) {
      secret.current = location.hash.slice(1);
      history.replaceState(null, "", location.pathname);
    }
    callAccount("check", { secret: secret.current }).then((failed) => setState((now) => (now === "done" ? now : failed ? "old" : "ready")));
  }, []);

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const { password } = Object.fromEntries(new FormData(e.currentTarget));
    const failed = await callAccount("password", { secret: secret.current, password });
    setProblem(failed);
    if (failed) return;
    setState("done");
    renew();
  }

  return (
    <>
      <Header>{null}</Header>
      <main className={page.main}>
        <section style={{ maxWidth: 480 }}>
          <h1>Set a new password</h1>
          {state === "checking" && <p>Checking your link.</p>}
          {state === "old" && (
            <>
              <p>This link has been used or is more than 30 minutes old. Your password has not changed.</p>
              <button type="button" className={button.button} onClick={() => openAccount("link")}>
                <EnvelopeSimpleIcon size={20} weight="fill" aria-hidden />
                Mail me a new link
              </button>
            </>
          )}
          {state === "ready" && (
            <>
              <p>At least 10 characters. A short sentence is easy to remember and hard to guess.</p>
              <form onSubmit={save} style={{ display: "grid", gap: "var(--s4)" }}>
                <label className={form.field}>
                  New password
                  <input name="password" type="password" required minLength={10} maxLength={200} autoComplete="new-password" autoFocus />
                </label>
                <p className={form.problem} role="alert">
                  {problem}
                </p>
                <button type="submit" className={`${button.button} ${form.main}`}>
                  <KeyIcon size={20} weight="fill" aria-hidden />
                  Set this password
                </button>
              </form>
            </>
          )}
          {state === "done" && (
            <>
              <p role="status">Your new password works from now on. You are signed in here and signed out everywhere else.</p>
              <Link href="/" className={button.button}>
                <CheckIcon size={20} weight="bold" aria-hidden />
                See what is on sale
              </Link>
            </>
          )}
        </section>
      </main>
    </>
  );
}
