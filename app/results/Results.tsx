"use client";

import { ArrowLeftIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { useState } from "react";
import button from "../../components/button.module.css";
import { Header } from "../../components/Header.tsx";
import { JustSold } from "../../components/JustSold.tsx";
import { KindFilter } from "../../components/KindFilter.tsx";
import page from "../../components/page.module.css";
import { useSaleroom } from "../../components/Saleroom.tsx";
import { useSite } from "../../components/Site.tsx";
import type { Kind, Sale } from "../../lib/messages.ts";

export function Results({ first }: { first: Sale[] }) {
  const { me } = useSaleroom();
  const { sold } = useSite();
  const [filter, setFilter] = useState<Kind>();
  // What the server sent with the page, and on top of it whatever has sold since.
  const sales = [...sold.filter((s) => !first.some((f) => f.lot === s.lot)), ...first].sort((a, b) => b.endedAt - a.endedAt);

  return (
    <>
      <Header>
        <Link href="/" className={button.button}>
          <ArrowLeftIcon size={20} weight="bold" aria-hidden />
          All lots
        </Link>
      </Header>
      <main className={page.main}>
        <section>
          <h1>Results</h1>
          <p>The last {first.length > 1 ? `${sales.length} ` : ""}sales, newest first. Pick one, then move along its line to go through the bids. Double-click the line to play it back.</p>
          <KindFilter kinds={sales.map((s) => s.kind)} filter={filter} onFilter={setFilter} />
          <JustSold sold={sales.filter((s) => !filter || s.kind === filter)} me={me?.paddle} long />
        </section>
      </main>
    </>
  );
}
