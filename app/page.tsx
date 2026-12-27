import { Connection } from "../components/Connection.tsx";

export default function Home() {
  return (
    <main>
      <h1>Live Auction</h1>
      <p>No lots yet. The saleroom opens in a later step.</p>
      <Connection />
    </main>
  );
}
