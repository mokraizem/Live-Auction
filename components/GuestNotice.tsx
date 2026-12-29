"use client";

import { SignInIcon, UserPlusIcon } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import button from "./button.module.css";
import { Dialog } from "./Dialog.tsx";
import dialog from "./Dialog.module.css";
import form from "./form.module.css";
import { Rule } from "./Rule.tsx";
import { useSaleroom } from "./Saleroom.tsx";
import { useSite } from "./Site.tsx";

const SEEN = "told-about-guests";
const read = (): string[] => {
  try {
    return JSON.parse(sessionStorage.getItem(SEEN) ?? "[]");
  } catch {
    return [];
  }
};

/** For a visitor without an account, the first time they open a lot. Once per lot until the tab is closed. */
export function GuestNotice({ item }: { item: string }) {
  const { account } = useSaleroom();
  const { openAccount } = useSite();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (account === null && !read().includes(item)) setOpen(true);
    if (account) setOpen(false);
  }, [account, item]);

  function close() {
    setOpen(false);
    try {
      sessionStorage.setItem(SEEN, JSON.stringify([...read(), item]));
    } catch {}
  }

  if (!open) return null;
  return (
    <Dialog wide label="Sign in before you bid" onClose={close}>
      <div className={dialog.stack}>
        <h2>Sign in before you bid</h2>
        <p>You can go in, bid and chat as a guest. But if you win as a guest, you have 5 minutes to sign in. After that the lot goes to the next highest bidder.</p>
        <Rule />
        <div className={dialog.row}>
          <button
            type="button"
            data-first
            className={`${button.button} ${form.main}`}
            onClick={() => {
              close();
              openAccount("signin");
            }}
          >
            <SignInIcon size={20} weight="fill" aria-hidden />
            Sign in
          </button>
          <button
            type="button"
            className={button.button}
            onClick={() => {
              close();
              openAccount("register");
            }}
          >
            <UserPlusIcon size={20} weight="fill" aria-hidden />
            Register
          </button>
          <button type="button" className={button.button} onClick={close}>
            Go in as a guest
          </button>
        </div>
      </div>
    </Dialog>
  );
}
