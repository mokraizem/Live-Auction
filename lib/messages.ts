// Every message between the browser and the realtime server.

export type Kind = "camera" | "radio" | "lamp" | "toy" | "flight";
export type Bidder = { name: string; paddle: number };
export type Bid = Bidder & { cents: number; at: number };

export type LotState = {
  lot: number; // this sale of the item; a new sale gets a new number
  item: string;
  title: string;
  kind: Kind;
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
  kind: Kind;
  made: string;
  condition: string;
  open: boolean;
  endsAt: number;
  startCents: number;
  cents: number; // the top bid, or the start price before there is one
  nextCents: number;
  leader: number | null; // a paddle
  bids: number;
  version: number;
};

/** A finished sale that had a winner. */
export type Sale = {
  lot: number;
  item: string;
  title: string;
  kind: Kind;
  endedAt: number;
  startCents: number;
  stepCents: number;
  bids: Bid[]; // newest first, so the winner is the first
};

export const REACTIONS = ["heart", "clap", "laugh", "fire", "wow"] as const;
export type Reaction = (typeof REACTIONS)[number];

export type ChatMessage = Bidder & {
  id: string;
  text: string;
  at: number;
  reply: (Bidder & { text: string }) | null;
  reactions: Partial<Record<Reaction, number[]>>; // the paddles that gave it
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
  "board:join": (message: Record<string, never>, reply: (r: Reply<{ lots: LotSummary[]; mine: number[]; sold: Sale[]; people: Record<string, number> }>) => void) => void;
  "lot:join": (message: { item: string }, reply: (r: Reply<{ state: LotState }>) => void) => void;
  "lot:leave": (message: { item: string }, reply: (r: Reply) => void) => void;
  "chat:join": (message: { item: string }, reply: (r: Reply<{ messages: ChatMessage[] }>) => void) => void;
  "chat:leave": (message: { item: string }, reply: (r: Reply) => void) => void;
  "chat:send": (message: { id: string; item: string; text: string; reply: string | null }, reply: (r: Reply) => void) => void;
  "chat:react": (message: { id: string; reaction: Reaction; on: boolean }, reply: (r: Reply) => void) => void;
  "bid:place": (message: { id: string; lot: number; cents: number }, reply: (r: Reply) => void) => void;
};

export type ServerEvents = {
  "bid:accepted": (message: { lot: number; item: string; version: number; endsAt: number; nextCents: number; bid: Bid }) => void;
  "lot:closed": (message: { lot: number; item: string; version: number; winner: (Bidder & { cents: number }) | null }) => void;
  "lot:opened": (state: LotState) => void;
  "board:lot": (lot: LotSummary) => void;
  "board:people": (message: { item: string; count: number }) => void;
  "board:sold": (sale: Sale) => void;
  "room:people": (message: { item: string; count: number; bidders: Bidder[]; demo: Bidder[] }) => void; // the first 60 with a paddle; demo bidders are not counted
  "chat:message": (message: { item: string; message: ChatMessage }) => void;
  "chat:reactions": (message: { item: string; id: string; reactions: ChatMessage["reactions"] }) => void;
  "you:outbid": (message: { lot: number; item: string; cents: number }) => void;
};
