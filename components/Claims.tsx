"use client";

import { SignInIcon, UserPlusIcon } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import type { Claim } from "../lib/messages.ts";
import { formatCents } from "../lib/money.ts";
import type { AccountForm } from "./AccountDialog.tsx";
import button from "./button.module.css";
import styles from "./Claims.module.css";
import { Clock } from "./Clock.tsx";
import { Dialog } from "./Dialog.tsx";
import dialog from "./Dialog.module.css";
import form from "./form.module.css";
import { Picture } from "./Picture.tsx";

/** What you won as a guest. It opens by itself once for each lot, and stays above the tray until you sign in or the time is up. */
export function Claims({ claims, busy, onAccount }: { claims: Claim[]; busy: boolean; onAccount: (form: AccountForm) => void }) {
  const [shown, setShown] = useState<number>();
  const told = useRef(new Set<number>());

  useEffect(() => {
    const fresh = claims.find((c) => !told.current.has(c.lot));
    if (!fresh || busy) return;
    told.current.add(fresh.lot);
    setShown(fresh.lot);
  }, [claims, busy]);

  const claim = claims.find((c) => c.lot === shown);

  return (
    <>
      {claims.map((c) => (
        <motion.button key={c.lot} type="button" className={styles.claim} initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} onClick={() => setShown(c.lot)}>
          <span className={`paper ${styles.small}`} style={{ ["--paper" as string]: `var(--${c.kind})` }}>
            <Picture src={c.picture} alt="" width={64} height={48} />
          </span>
          <span>
            <strong>You won. Sign in to keep it</strong>
            <small>{c.title}</small>
          </span>
          <Clock endsAt={c.until} />
        </motion.button>
      ))}

      {claim && (
        <Dialog key={claim.lot} label="You won" onClose={() => setShown(undefined)}>
          <div className={dialog.stack}>
            <div className={`paper ${styles.picture}`} style={{ ["--paper" as string]: `var(--${claim.kind})` }}>
              <Picture src={claim.picture} alt="" width={400} height={300} />
              <span className={styles.clock}>
                <Clock endsAt={claim.until} size={30} />
              </span>
            </div>
            <h2>You won for {formatCents(claim.cents)}</h2>
            <p>
              Sign in or register before the time is up, and the {claim.title.toLowerCase()} is yours.{" "}
              {claim.next ? `If not, it goes to paddle ${claim.next.paddle} for ${formatCents(claim.next.cents)}.` : "If not, nobody gets it, because nobody else bid."}
            </p>
            <div className={dialog.row}>
              {(["signin", "register"] as const).map((kind) => (
                <button
                  key={kind}
                  type="button"
                  data-first={kind === "signin" || undefined}
                  className={`${button.button} ${kind === "signin" ? form.main : ""}`}
                  onClick={() => {
                    setShown(undefined);
                    onAccount(kind);
                  }}
                >
                  {kind === "signin" ? <SignInIcon size={20} weight="fill" aria-hidden /> : <UserPlusIcon size={20} weight="fill" aria-hidden />}
                  {kind === "signin" ? "Sign in" : "Register"}
                </button>
              ))}
              <button type="button" className={button.button} onClick={() => setShown(undefined)}>
                Later
              </button>
            </div>
          </div>
        </Dialog>
      )}
    </>
  );
}
