import { Connection } from "../components/Connection.tsx";
import { Header } from "../components/Header.tsx";
import { LotTiles } from "../components/LotTiles.tsx";
import page from "../components/page.module.css";
import { readLots } from "../lib/lots.ts";

export const dynamic = "force-dynamic";

// shortcut: a plain list to get into the lots, replaced by the seven sections in step 5
export default async function Home() {
  return (
    <>
      <Header>
        <Connection />
      </Header>
      <main className={page.main}>
        <section>
          <h2>On sale now</h2>
          <p>Click one to go in and bid.</p>
          <LotTiles first={await readLots()} />
        </section>
      </main>
    </>
  );
}
