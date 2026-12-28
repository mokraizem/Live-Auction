import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import mark from "../app/icon.svg";
import styles from "./page.module.css";

export function Header({ children }: { children: ReactNode }) {
  return (
    <header className={styles.header}>
      <Link href="/" className={styles.name}>
        <Image src={mark} alt="" width={28} height={28} unoptimized />
        Live Auction
      </Link>
      {children}
    </header>
  );
}
