import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { readLot, readLots } from "../../../lib/lots.ts";
import { LotPage } from "./LotPage.tsx";

type Props = { params: Promise<{ item: string }> };

const lotOf = cache(readLot); // the title and the page ask for the same lot

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lot = await lotOf((await params).item);
  return lot ? { title: `${lot.title}, Live Auction`, description: `${lot.made}. ${lot.condition}. Bid live with play money.` } : {};
}

export default async function Page({ params }: Props) {
  const { item } = await params;
  const [lot, board] = await Promise.all([lotOf(item), readLots()]);
  if (!lot) notFound();
  return <LotPage key={item} first={lot} board={board} />;
}
