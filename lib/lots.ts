import type { LotState, LotSummary } from "./messages.ts";

// Read by the web server for the first view of a page. After that the browser hears changes over its socket.
async function read<T>(path: string): Promise<T | undefined> {
  const res = await fetch(`http://realtime:3001/lots${path}`, { cache: "no-store", signal: AbortSignal.timeout(5000) });
  if (res.status === 404) return undefined;
  if (!res.ok) throw new Error(`realtime answered ${res.status}`);
  return res.json();
}

export const readLots = async () => (await read<LotSummary[]>(""))!;
export const readLot = (item: string) => read<LotState>(`/${encodeURIComponent(item)}`);
