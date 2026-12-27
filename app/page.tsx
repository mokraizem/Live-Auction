import Link from "next/link";
import { Connection } from "../components/Connection.tsx";

export default function Home() {
  return (
    <main style={{ display: "grid", justifyItems: "start", gap: "var(--s4)", padding: "var(--s7) var(--margin)" }}>
      <h1 style={{ font: "var(--large-title)" }}>Live Auction</h1>
      <p>
        The lots are not shown here yet. See the <Link href="/design">design page</Link>.
      </p>
      <Connection />
    </main>
  );
}
