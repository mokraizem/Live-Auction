"use client";

import { ArrowLeftIcon, SignInIcon } from "@phosphor-icons/react";
import Link from "next/link";
import type { ReactNode } from "react";
import button from "./button.module.css";
import form from "./form.module.css";
import { Header } from "./Header.tsx";
import page from "./page.module.css";
import { useSaleroom } from "./Saleroom.tsx";
import { useSite } from "./Site.tsx";

/** A page for people with an account, or for admins. What it shows comes over the socket, where the server checks who asks. */
export function Page({ title, admin = false, children }: { title: string; admin?: boolean; children: ReactNode }) {
  const { account } = useSaleroom();
  const { openAccount } = useSite();
  return (
    <>
      <Header>
        <Link href="/" className={button.button}>
          <ArrowLeftIcon size={20} weight="bold" aria-hidden />
          All lots
        </Link>
      </Header>
      <main className={page.main}>
        {account && (!admin || account.admin) ? (
          children
        ) : (
          <section>
            <h1>{title}</h1>
            <p>{account === undefined ? "One moment." : account ? "Only admins can see this page." : "Sign in to see this page."}</p>
            {account === null && (
              <button type="button" className={`${button.button} ${form.main}`} onClick={() => openAccount("signin")}>
                <SignInIcon size={20} weight="fill" aria-hidden />
                Sign in
              </button>
            )}
          </section>
        )}
      </main>
    </>
  );
}
