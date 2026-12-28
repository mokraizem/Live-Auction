"use client";

import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import mark from "../app/icon.svg";
import styles from "./page.module.css";
import { useSaleroom } from "./Saleroom.tsx";

export function Header({ children }: { children: ReactNode }) {
  const { me } = useSaleroom();
  return (
    <header className={styles.header}>
      <Link href="/" className={styles.name}>
        <Image src={mark} alt="" width={28} height={28} unoptimized />
        Live Auction
      </Link>
      {children}
      {me && (
        <span className={styles.me} title={`${me.name}, paddle ${me.paddle}`}>
          <span className="hidden">Your paddle: </span>
          {me.paddle}
        </span>
      )}
    </header>
  );
}
