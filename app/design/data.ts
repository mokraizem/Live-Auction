import { AngleIcon, ApertureIcon, ArrowsOutLineHorizontalIcon, HandGrabbingIcon, RulerIcon } from "@phosphor-icons/react";
import type { Bidder } from "../../components/Crowd.tsx";
import { ME, type Lot } from "../../components/lots.ts";
import type { Part } from "../../components/ObjectViewer.tsx";
import type { View } from "../../components/viewer.ts";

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

/** Same framing as public/lots/camera.webp, so the 3D view replaces it without a jump. */
export const home: View = { az: 0.62, el: 0.1, tall: 3.604, at: [-0.327, 5.55, -0.198] };

export const parts: Part[] = [
  { name: "Lens", note: "Glass is clear. The ring turns freely through every stop.", icon: ApertureIcon, point: [0, 6.2, 0.75], view: { az: 0.2, el: 0.05, tall: 1.9, at: [0, 6.1, 0.5] } },
  { name: "Bellows", note: "The leather folds evenly, with no light leaks.", icon: ArrowsOutLineHorizontalIcon, point: [0.42, 6.25, -0.1], view: { az: 1.35, el: 0.12, tall: 2.3, at: [0, 6.1, -0.1] } },
  { name: "Focusing rail", note: "Slides out to focus. Nickel worn at the front edge.", icon: RulerIcon, point: [0.25, 5.52, 0.95], view: { az: 0.85, el: 0.5, tall: 1.9, at: [0, 5.6, 0.6] } },
  { name: "Tilting head", note: "Holds any angle. All four bolts are original.", icon: AngleIcon, point: [0.24, 4.94, 0.27], view: { az: 1.1, el: -0.05, tall: 2.1, at: [0, 5.1, 0] } },
  { name: "Carrying strap", note: "Replaced once, stitching sound.", icon: HandGrabbingIcon, point: [0, 7.17, -0.78], view: { az: 2.5, el: 0.4, tall: 2.6, at: [0, 6.5, -0.6] } },
];
