// Every message between the browser and the realtime server.

export const KINDS = ["camera", "radio", "lamp", "toy", "flight", "furniture", "other"] as const;
export type Kind = (typeof KINDS)[number];
export type Bidder = { name: string; paddle: number; photo?: string }; // photo: the id of a picture
export type Account = { email: string; admin: boolean };
export type Winner = Bidder & { cents: number };
export type Bid = Bidder & { cents: number; at: number };

export type LotState = {
  lot: number; // this sale of the item; a new sale gets a new number
  item: string;
  title: string;
  kind: Kind;
  made: string;
  condition: string;
  picture: string;
  open: boolean;
  endsAt: number;
  startCents: number;
  nextCents: number; // the least that counts as a bid
  stepCents: number;
  version: number; // ignore anything older than what you have
  again: boolean; // it is sold again afterwards
  winner: Winner | null; // once it is closed
  claimUntil: number | null; // the winner is a guest and has to sign in before this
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
  picture: string;
  open: boolean;
  endsAt: number;
  startCents: number;
  cents: number; // the top bid, or the start price before there is one
  nextCents: number;
  leader: number | null; // a paddle
  claimUntil: number | null;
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
  picture: string;
  winner: Winner;
  passed: boolean; // someone who bid more did not sign in in time
  bids: Bid[]; // newest first
};

/** A lot you won as a guest. */
export type Claim = { lot: number; item: string; title: string; kind: Kind; picture: string; cents: number; until: number; next: { paddle: number; cents: number } | null };

/** A lot that is yours. */
export type Owned = { lot: number; item: string; title: string; kind: Kind; made: string; picture: string; deleted: boolean; cents: number; at: number };

export type Item = {
  slug: string;
  title: string;
  kind: Kind;
  made: string;
  condition: string;
  startCents: number;
  stepCents: number;
  runSeconds: number;
  again: boolean;
};
export type AdminItem = Item & { onSale: boolean; picture: string | null; sold: number };
export type Person = {
  id: string;
  name: string;
  paddle: number;
  photo?: string;
  email: string | null; // null for a guest
  admin: boolean;
  blocked: boolean;
  online: boolean;
  joinedAt: number;
  bids: number;
  won: number;
};
export type PersonBid = { item: string; title: string; cents: number; at: number };
export type AdminMessage = Bidder & { id: string; guest: string | null; admin: boolean; blocked: boolean; text: string; at: number; reply: { name: string; text: string } | null };
export type AdminChat = { item: string; title: string; kind: Kind; picture: string; count: number; last: { name: string; text: string; at: number } };
export type Overview = { online: number; accounts: number; guests: number; waiting: number; hours: { at: number; sold: number; cents: number }[] };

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
  | "not-allowed"
  | "no-picture"
  | "failed";

export type Reply<T = object> = ({ ok: true } & T) | { ok: false; reason: Refusal };

export type ClientEvents = {
  "clock:read": (message: Record<string, never>, reply: (r: Reply<{ now: number }>) => void) => void;
  "paddle:taken": (message: Record<string, never>, reply: (r: Reply<{ taken: number[] }>) => void) => void;
  "guest:join": (message: Bidder, reply: (r: Reply) => void) => void;
  "board:join": (message: Record<string, never>, reply: (r: Reply<{ lots: LotSummary[]; mine: number[]; sold: Sale[]; people: Record<string, number>; claims: Claim[] }>) => void) => void;
  "lot:join": (message: { item: string }, reply: (r: Reply<{ state: LotState }>) => void) => void;
  "lot:leave": (message: { item: string }, reply: (r: Reply) => void) => void;
  "chat:join": (message: { item: string }, reply: (r: Reply<{ messages: ChatMessage[] }>) => void) => void;
  "chat:leave": (message: { item: string }, reply: (r: Reply) => void) => void;
  "chat:send": (message: { id: string; item: string; text: string; reply: string | null }, reply: (r: Reply) => void) => void;
  "chat:react": (message: { id: string; reaction: Reaction; on: boolean }, reply: (r: Reply) => void) => void;
  "bid:place": (message: { id: string; lot: number; cents: number }, reply: (r: Reply) => void) => void;
  "me:rename": (message: { name: string }, reply: (r: Reply) => void) => void;
  "me:items": (message: Record<string, never>, reply: (r: Reply<{ items: Owned[] }>) => void) => void;

  // For admins only. The server looks up the role every time.
  "admin:overview": (message: Record<string, never>, reply: (r: Reply<{ overview: Overview }>) => void) => void;
  "admin:items": (message: Record<string, never>, reply: (r: Reply<{ items: AdminItem[] }>) => void) => void;
  "admin:save": (message: Omit<Item, "slug"> & { slug: string | null }, reply: (r: Reply<{ slug: string }>) => void) => void;
  "admin:sale": (message: { slug: string; on: boolean }, reply: (r: Reply) => void) => void;
  "admin:delete": (message: { slug: string }, reply: (r: Reply) => void) => void;
  "admin:people": (message: { search: string }, reply: (r: Reply<{ people: Person[] }>) => void) => void;
  "admin:person": (message: { id: string }, reply: (r: Reply<{ items: Owned[]; bids: PersonBid[] }>) => void) => void;
  "admin:block": (message: { id: string; on: boolean }, reply: (r: Reply) => void) => void;
  "admin:chats": (message: Record<string, never>, reply: (r: Reply<{ chats: AdminChat[] }>) => void) => void;
  "admin:chat": (message: { item: string }, reply: (r: Reply<{ messages: AdminMessage[] }>) => void) => void;
  "admin:remove": (message: { id: string }, reply: (r: Reply) => void) => void;
  "admin:clear": (message: { item: string }, reply: (r: Reply) => void) => void;
};

export type ServerEvents = {
  "bid:accepted": (message: { lot: number; item: string; version: number; endsAt: number; nextCents: number; bid: Bid }) => void;
  "lot:closed": (message: { lot: number; item: string; version: number; winner: Winner | null; claimUntil: number | null }) => void; // again when it passes to someone else, and when it is final
  "lot:opened": (state: LotState) => void;
  "board:all": (lots: LotSummary[]) => void; // something was added or taken off
  "board:lot": (lot: LotSummary) => void;
  "board:people": (message: { item: string; count: number }) => void;
  "board:sold": (sale: Sale) => void;
  "room:people": (message: { item: string; count: number; bidders: Bidder[]; demo: Bidder[] }) => void; // the first 60 with a paddle; demo bidders are not counted
  "chat:message": (message: { item: string; message: ChatMessage }) => void;
  "chat:reactions": (message: { item: string; id: string; reactions: ChatMessage["reactions"] }) => void;
  "chat:removed": (message: { item: string; id: string }) => void;
  "chat:cleared": (message: { item: string }) => void;
  "you:claims": (claims: Claim[]) => void;
  "you:outbid": (message: { lot: number; item: string; cents: number }) => void;
};
