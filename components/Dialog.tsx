"use client";

import { useEffect, useRef, type ReactNode } from "react";
import styles from "./Dialog.module.css";

/** Over the page, which goes out of focus behind it. Escape closes it. */
export function Dialog({ label, wide = false, onClose, children }: { label: string; wide?: boolean; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const box = dialog.current!;
    if (!box.open) box.showModal();
    box.querySelector<HTMLElement>("[data-first]")?.focus(); // autoFocus runs before the dialog is open
  }, []);
  return (
    <dialog ref={dialog} className={`${styles.dialog} ${wide ? styles.wide : ""}`} aria-label={label} onClose={onClose}>
      {children}
    </dialog>
  );
}
