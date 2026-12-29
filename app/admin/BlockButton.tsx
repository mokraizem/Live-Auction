"use client";

import { LockOpenIcon, ProhibitIcon } from "@phosphor-icons/react";
import { useState } from "react";
import button from "../../components/button.module.css";
import { useSaleroom } from "../../components/Saleroom.tsx";
import styles from "./admin.module.css";
import { useTell } from "./Told.tsx";

/** Blocks someone, and then is the button that unblocks them. */
export function BlockButton({ who, onDone }: { who: { id: string; name: string; blocked: boolean }; onDone: (blocked: boolean) => void }) {
  const { ask } = useSaleroom();
  const tell = useTell();
  const [busy, setBusy] = useState(false);
  const Icon = who.blocked ? LockOpenIcon : ProhibitIcon;

  async function press() {
    if (busy) return;
    setBusy(true);
    const on = !who.blocked;
    const reply = await ask("admin:block", { id: who.id, on });
    setBusy(false);
    if (!reply.ok) return tell(`${who.name} could not be ${on ? "blocked" : "unblocked"}. Try again.`, true);
    onDone(on);
    tell(on ? `${who.name} is blocked. They were cut off, and cannot sign in, bid or chat.` : `${who.name} is unblocked, and can sign in, bid and chat again.`);
  }

  return (
    <button type="button" className={`${button.button} ${who.blocked ? styles.unblock : styles.block}`} aria-label={`${who.blocked ? "Unblock" : "Block"} ${who.name}`} aria-busy={busy} onClick={press}>
      <Icon size={20} weight="bold" aria-hidden />
      {who.blocked ? "Unblock" : "Block"}
    </button>
  );
}
