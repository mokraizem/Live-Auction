"use client";

import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import mark from "../app/icon.svg";
import { AccountMenu } from "./AccountMenu.tsx";
import styles from "./page.module.css";
import { ThemeSwitch } from "./ThemeSwitch.tsx";

export function Header({ children }: { children: ReactNode }) {
  return (
    <header className={styles.header}>
      <Link href="/" className={styles.name}>
        <Image src={mark} alt="" width={28} height={28} unoptimized />
        Going Twice
      </Link>
      {children}
      <ThemeSwitch />
      <AccountMenu />
    </header>
  );
}
