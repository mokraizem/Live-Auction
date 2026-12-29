"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { Page } from "../../components/Page.tsx";
import styles from "./admin.module.css";
import { Chat } from "./Chat.tsx";
import { Lots } from "./Lots.tsx";
import { Overview } from "./Overview.tsx";
import { People } from "./People.tsx";
import { tabs, type Tab } from "./tabs.ts";
import { Told } from "./Told.tsx";

const contents = { overview: Overview, lots: Lots, people: People, chat: Chat };

export function Admin({ tab }: { tab: Tab }) {
  const Content = contents[tab];
  return (
    <Page title="Admin" admin>
      <div className={styles.admin}>
        <nav aria-label="Admin">
          {(Object.keys(tabs) as Tab[]).map((key) => {
            const { name, icon: Icon } = tabs[key];
            return (
              <Link key={key} href={key === "overview" ? "/admin" : `/admin/${key}`} aria-current={key === tab ? "page" : undefined}>
                {key === tab && <motion.span layoutId="tab" className={styles.here} />}
                <Icon size={22} weight="fill" aria-hidden />
                <span>{name}</span>
              </Link>
            );
          })}
        </nav>
        <div className={styles.content}>
          <Told>
            <Content />
          </Told>
        </div>
      </div>
    </Page>
  );
}
