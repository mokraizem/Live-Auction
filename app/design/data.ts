import type { Bidder } from "../../lib/messages.ts";
import { ME, type Lot } from "../../components/lots.ts";

export const bidders: Bidder[] = [
  { paddle: 88, name: "Ines" },
  { paddle: 14, name: "Tomas" },
  { paddle: 203, name: "Aiko" },
  { paddle: 41, name: "Femi" },
  { paddle: 67, name: "Greta" },
  { paddle: 152, name: "Luis" },
];

/** A made-up run of bids. Only 27, "you", is not a demo bidder. */
const run = (start: number, step: number, paddles: number[]) => paddles.map((paddle, i) => ({ paddle, cents: (start + step * i) * 100 }));

export const lots: Lot[] = [
  { id: "camera", title: "Folding plate camera on a tripod", kind: "camera", made: "Leather, nickel and oak", condition: "Shutter sticks at slow speeds", stepCents: 2000, bids: run(980, 20, [14, 88, 14, 41, 203, 41, 88]) },
  { id: "lantern", title: "Lamp post with a hanging lantern", kind: "lamp", made: "Oak post, stone foot, iron", condition: "Post split near the top", stepCents: 500, bids: run(120, 5, [67, 14]) },
  { id: "glass-lamp", title: "Stained glass table lamp", kind: "lamp", made: "Leaded glass, cast metal foot", condition: "Two beads missing from the fringe", stepCents: 1000, bids: run(240, 10, [67, 152, 67, 14, 152]) },
  { id: "car", title: "Green toy car with tail fins", kind: "toy", made: "Painted metal, rubber tires", condition: "Paint worn on the roof", stepCents: 500, bids: run(60, 5, [203, 88, 203, ME, 41, 203, 41, 88, 41]) },
  { id: "radio", title: "Radio and disc player", kind: "radio", made: "Molded plastic, steel aerial", condition: "Plays. Aerial slightly bent", stepCents: 200, bids: run(48, 2, [14, 67, ME]) },
  { id: "helmet", title: "Pilot's helmet with mask", kind: "flight", made: "Leather, rubber and glass", condition: "Leather dry at the chin strap", stepCents: 1000, bids: run(310, 10, [152, 41, 152, 88]) },
  { id: "bronze-lamp", title: "Bronze lamp with a flower shade", kind: "lamp", made: "Cast bronze, frosted glass", condition: "Rewired, works", stepCents: 1000, bids: run(180, 10, [203, 152, 203, 14, 152, 67]) },
];

/** How long each lot runs from the moment the page opens, in seconds. */
export const runs: Record<string, number> = { camera: 95, car: 48, "glass-lamp": 140, helmet: 204, radio: 267, "bronze-lamp": 331, lantern: 418 };

/** How far the demo bidders follow you, in cents. After that the lot is yours. */
export const limits: Record<string, number> = { camera: 160000, car: 13000, "glass-lamp": 34000, helmet: 40000, radio: 7000, "bronze-lamp": 27000, lantern: 15000 };
