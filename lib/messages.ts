// Every message between the browser and the realtime server.

export type Bidder = { name: string; paddle: number };
export type Bid = Bidder & { cents: number; at: number };

export type LotState = {
  lot: number; // this sale of the item; a new sale gets a new number
  item: string;
  title: string;
  kind: string;
  made: string;
  condition: string;
  open: boolean;
  endsAt: number;
  nextCents: number; // the least that counts as a bid
  stepCents: number;
  version: number; // ignore anything older than what you have
  bids: Bid[]; // newest first, the last 20
};

export type Refusal =
  | "invalid" // the message made no sense
  | "slow-down"
  | "signed-out"
  | "no-paddle" // choose a name and paddle first
  | "paddle-taken"
  | "has-paddle"
  | "not-found"
  | "closed"
  | "too-low"
  | "leading"
  | "failed";

export type Reply<T = object> = ({ ok: true } & T) | { ok: false; reason: Refusal };

export type ClientEvents = {
  "clock:read": (message: Record<string, never>, reply: (r: Reply<{ now: number }>) => void) => void;
  "guest:join": (message: Bidder, reply: (r: Reply) => void) => void;
  "lot:join": (message: { item: string }, reply: (r: Reply<{ state: LotState }>) => void) => void;
  "lot:leave": (message: { item: string }, reply: (r: Reply) => void) => void;
  "bid:place": (message: { id: string; lot: number; cents: number }, reply: (r: Reply) => void) => void;
};

export type ServerEvents = {
  "bid:accepted": (message: { lot: number; item: string; version: number; endsAt: number; nextCents: number; bid: Bid }) => void;
  "lot:closed": (message: { lot: number; item: string; version: number; winner: (Bidder & { cents: number }) | null }) => void;
  "lot:opened": (state: LotState) => void;
  "room:count": (message: { item: string; count: number }) => void;
  "you:outbid": (message: { lot: number; item: string; cents: number }) => void;
};
