import type { LotState, LotSummary, Sale } from "./messages.ts";

// Read by the web server for the first view of a page. After that the browser hears changes over its socket.
async function read<T>(path: string): Promise<T | undefined> {
  const res = await fetch(new URL(path, process.env.REALTIME_URL ?? "http://realtime:3001"), { cache: "no-store", signal: AbortSignal.timeout(5000) });
  if (res.status === 404) return undefined;
  if (!res.ok) throw new Error(`realtime answered ${res.status}`);
  return res.json();
}

export const readLots = async () => (await read<LotSummary[]>("/lots"))!;
export const readLot = (item: string) => read<LotState>(`/lots/${encodeURIComponent(item)}`);
export const readSold = async () => (await read<Sale[]>("/sold"))!;
export const readResults = async () => (await read<Sale[]>("/sold/all"))!;
