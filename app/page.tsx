import { readLot, readLots, readSold } from "../lib/lots.ts";
import { Home } from "./Home.tsx";

export const dynamic = "force-dynamic";

export default async function Page() {
  const [lots, sold] = await Promise.all([readLots(), readSold()]);
  const soonest = lots.toSorted((a, b) => Number(b.open) - Number(a.open) || a.endsAt - b.endsAt)[0]!;
  return <Home block={(await readLot(soonest.item))!} lots={lots} sold={sold} />;
}
