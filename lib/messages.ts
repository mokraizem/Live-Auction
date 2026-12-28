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
  startCents: number;
  nextCents: number; // the least that counts as a bid
  stepCents: number;
  version: number; // ignore anything older than what you have
  bids: Bid[]; // newest first, the last 100
};

/** One line of the closing board. */
export type LotSummary = {
  lot: number;
  item: string;
  title: string;
  kind: string;
  open: boolean;
  endsAt: number;
  cents: number; // the top bid, or the start price before there is one
  bids: number;
  version: number;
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
  "paddle:taken": (message: Record<string, never>, reply: (r: Reply<{ taken: number[] }>) => void) => void;
  "guest:join": (message: Bidder, reply: (r: Reply) => void) => void;
  "board:join": (message: Record<string, never>, reply: (r: Reply<{ lots: LotSummary[] }>) => void) => void;
  "lot:join": (message: { item: string }, reply: (r: Reply<{ state: LotState }>) => void) => void;
  "lot:leave": (message: { item: string }, reply: (r: Reply) => void) => void;
  "bid:place": (message: { id: string; lot: number; cents: number }, reply: (r: Reply) => void) => void;
};

export type ServerEvents = {
  "bid:accepted": (message: { lot: number; item: string; version: number; endsAt: number; nextCents: number; bid: Bid }) => void;
  "lot:closed": (message: { lot: number; item: string; version: number; winner: (Bidder & { cents: number }) | null }) => void;
  "lot:opened": (state: LotState) => void;
  "board:lot": (lot: LotSummary) => void;
  "room:people": (message: { item: string; count: number; bidders: Bidder[] }) => void; // the first 12 with a paddle
  "you:outbid": (message: { lot: number; item: string; cents: number }) => void;
};
