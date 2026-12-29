"use client";

import { GaugeIcon, GearSixIcon, PackageIcon, SignOutIcon } from "@phosphor-icons/react";
import Link from "next/link";
import styles from "./AccountMenu.module.css";
import button from "./button.module.css";
import { Face } from "./Face.tsx";
import form from "./form.module.css";
import { useSaleroom } from "./Saleroom.tsx";
import { useSite } from "./Site.tsx";

/** The right end of the header: the way in, or who you are and where you can go. */
export function AccountMenu() {
  const { me, account, signOut } = useSaleroom();
  const { openAccount } = useSite();

  if (!account || !me) {
    return (
      <div className={styles.end}>
        {account === null && (
          <>
            <button type="button" className={button.button} onClick={() => openAccount("signin")}>
              Sign in
            </button>
            <button type="button" className={`${button.button} ${form.main}`} onClick={() => openAccount("register")}>
              Register
            </button>
          </>
        )}
        {me && (
          <span className={styles.me} title={`${me.name}, paddle ${me.paddle}`}>
            <span className="hidden">Your paddle: </span>
            {me.paddle}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className={styles.end}>
      <button type="button" className={`${styles.me} ${styles.open}`} popoverTarget="account-menu" aria-label={`${me.name}, paddle ${me.paddle}. Your menu`}>
        <Face who={me} />
      </button>
      <div id="account-menu" popover="auto" className={styles.menu} onClick={(e) => (e.target as Element).closest("a, button") && e.currentTarget.hidePopover()}>
        <p>
          <strong>{me.name}</strong>
          <small>
            Paddle {me.paddle}
            {account.admin && ", admin"}
          </small>
        </p>
        {!account.admin && (
          <Link href="/items">
            <PackageIcon size={22} weight="fill" aria-hidden />
            Your items
          </Link>
        )}
        <Link href="/settings">
          <GearSixIcon size={22} weight="fill" aria-hidden />
          Settings
        </Link>
        {account.admin && (
          <Link href="/admin">
            <GaugeIcon size={22} weight="fill" aria-hidden />
            Admin
          </Link>
        )}
        <button type="button" onClick={signOut}>
          <SignOutIcon size={22} weight="fill" aria-hidden />
          Sign out
        </button>
      </div>
    </div>
  );
}
