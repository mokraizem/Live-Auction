import type { Metadata } from "next";
import { readResults } from "../../lib/lots.ts";
import { Results } from "./Results.tsx";

export const metadata: Metadata = { title: "Results, Live Auction", description: "What sold, for how much, and how the bidding went." };
export const dynamic = "force-dynamic";

export default async function Page() {
  return <Results first={await readResults()} />;
}
