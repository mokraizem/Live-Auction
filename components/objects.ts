import {
  AngleIcon, ApertureIcon, ArrowsOutLineHorizontalIcon, BroadcastIcon, CircleIcon, CubeIcon, DiscIcon, EyeglassesIcon, FlowerIcon, HandGrabbingIcon, HeadphonesIcon, LampIcon, LeafIcon, LightbulbIcon, PlayIcon, RulerIcon, SpeakerHighIcon, TagIcon, WarningIcon, WindIcon, WrenchIcon,
} from "@phosphor-icons/react/dist/ssr";
import type { Icon } from "@phosphor-icons/react";
import type { View } from "./viewer.ts";

export type Part = { name: string; note: string; icon: Icon; point: View["at"]; view: View };

type Thing = {
  home: View; // the same framing as public/lots/*.webp, so the 3D view replaces the picture without a jump
  parts: Part[];
  credit: { name: string; by: string; licence: string; url: string };
};

const source = "https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/";

/** What there is to look at on each object. Positions count from its center, and its longest side is 2 long. */
export const objects: Record<string, Thing> = {
  camera: {
    home: { az: 0.62, el: 0.1, tall: 1.0, at: [0, 0.54, 0] },
    parts: [
      { name: "Lens", note: "Glass is clear. The ring turns freely through every stop.", icon: ApertureIcon, point: [0.091, 0.72, 0.263], view: { az: 0.2, el: 0.05, tall: 0.527, at: [0.091, 0.693, 0.194] } },
      { name: "Bellows", note: "The leather folds evenly, with no light leaks.", icon: ArrowsOutLineHorizontalIcon, point: [0.207, 0.734, 0.027], view: { az: 1.35, el: 0.12, tall: 0.638, at: [0.091, 0.693, 0.027] } },
      { name: "Focusing rail", note: "Slides out to focus. Nickel worn at the front edge.", icon: RulerIcon, point: [0.16, 0.532, 0.318], view: { az: 0.85, el: 0.5, tall: 0.527, at: [0.091, 0.554, 0.221] } },
      { name: "Tilting head", note: "Holds any angle. All four bolts are original.", icon: AngleIcon, point: [0.157, 0.371, 0.13], view: { az: 1.1, el: -0.05, tall: 0.583, at: [0.091, 0.415, 0.055] } },
      { name: "Carrying strap", note: "Replaced once, stitching sound.", icon: HandGrabbingIcon, point: [0.091, 0.989, -0.162], view: { az: 2.5, el: 0.4, tall: 0.721, at: [0.091, 0.804, -0.112] } },
    ],
    credit: { name: "Antique Camera", by: "Maximillan Kamps, UX3D", licence: "CC0", url: `${source}AntiqueCamera` },
  },
  lantern: {
    home: { az: 0.4, el: 0.05, tall: 2.24, at: [0, 0, 0] },
    parts: [
      { name: "Lantern", note: "Glass whole on all four sides. The chain is iron.", icon: LampIcon, point: [0.44, 0.33, 0.09], view: { az: 0.3, el: 0.05, tall: 0.8, at: [0.42, 0.36, 0] } },
      { name: "Split", note: "Runs down from the top of the post. Old and stable.", icon: WarningIcon, point: [-0.3, 0.86, 0.08], view: { az: -0.3, el: 0.15, tall: 0.9, at: [-0.25, 0.72, 0] } },
      { name: "Iron plates", note: "Four bolts each, light rust.", icon: WrenchIcon, point: [-0.3, 0.48, 0.1], view: { az: -0.5, el: 0.05, tall: 0.8, at: [-0.2, 0.5, 0] } },
      { name: "Stone foot", note: "One piece of granite, corners chipped.", icon: CubeIcon, point: [-0.29, -0.82, 0.17], view: { az: 0.5, el: 0.35, tall: 0.9, at: [-0.29, -0.72, 0] } },
    ],
    credit: { name: "Lantern", by: "Microsoft and Frank Galligan", licence: "CC0", url: `${source}Lantern` },
  },
  "glass-lamp": {
    home: { az: 0.5, el: 0.05, tall: 2.24, at: [0, 0, 0] },
    parts: [
      { name: "Shade", note: "No cracked panes. The lead lines are tight.", icon: LampIcon, point: [0.3, 0.5, 0.5], view: { az: 0.5, el: 0.2, tall: 1.2, at: [0, 0.45, 0] } },
      { name: "Bead fringe", note: "Two beads are missing, on the far side.", icon: WarningIcon, point: [-0.3, 0.14, 0.42], view: { az: -0.5, el: -0.1, tall: 0.9, at: [-0.15, 0.2, 0.2] } },
      { name: "Lit column", note: "Has its own bulb behind the roses.", icon: LightbulbIcon, point: [0.02, -0.1, 0.17], view: { az: 0.1, el: 0.05, tall: 0.9, at: [0, -0.1, 0] } },
      { name: "Metal foot", note: "Heavy, does not rock. Four claws.", icon: CubeIcon, point: [0.12, -0.88, 0.2], view: { az: 0.4, el: 0.3, tall: 0.8, at: [0, -0.75, 0] } },
    ],
    credit: { name: "Stained Glass Lamp", by: "Wayfair and Eric Chadwick", licence: "CC BY 4.0, simplified and compressed", url: `${source}StainedGlassLamp` },
  },
  car: {
    home: { az: 0.7, el: 0.24, tall: 1.702, at: [0, 0, 0] },
    parts: [
      { name: "Headlights", note: "Both lenses are there. They do not light.", icon: LightbulbIcon, point: [0.33, 0, 0.93], view: { az: 0.45, el: 0.12, tall: 0.9, at: [0.1, 0, 0.6] } },
      { name: "Roof", note: "Paint worn around the number 1.", icon: WarningIcon, point: [0, 0.3, 0.02], view: { az: 0.5, el: 0.95, tall: 1.1, at: [0, 0.1, 0] } },
      { name: "Wheels", note: "White-wall tires, all four turn.", icon: CircleIcon, point: [0.43, -0.21, 0.69], view: { az: 1.25, el: 0.05, tall: 0.75, at: [0.3, -0.12, 0.6] } },
      { name: "Tail fins", note: "Straight, chrome tips intact.", icon: ArrowsOutLineHorizontalIcon, point: [0.4, 0.19, -0.85], view: { az: 2.35, el: 0.25, tall: 0.9, at: [0.1, 0, -0.6] } },
    ],
    credit: { name: "Toy Car", by: "Guido Odendahl and Eric Chadwick", licence: "CC0", url: `${source}ToyCar` },
  },
  radio: {
    home: { az: 0.42, el: 0.2, tall: 2.454, at: [0, 0, 0] },
    parts: [
      { name: "Display", note: "Lights up blue, every segment works.", icon: PlayIcon, point: [0, 0.03, 0.87], view: { az: 0.1, el: 0.2, tall: 1.1, at: [0, 0.05, 0.5] } },
      { name: "Speaker", note: "Clear at half volume, buzzes above that.", icon: SpeakerHighIcon, point: [0.92, -0.42, 0.15], view: { az: 1.35, el: 0.02, tall: 1.2, at: [0.4, -0.3, 0.1] } },
      { name: "Disc lid", note: "Opens and closes with a click.", icon: DiscIcon, point: [0, 0.48, 0.15], view: { az: 0.3, el: 0.8, tall: 1.5, at: [0, 0.2, 0] } },
      { name: "Aerial", note: "Slightly bent, still slides out.", icon: BroadcastIcon, point: [0.9, 0.55, -0.46], view: { az: 0.9, el: 0.1, tall: 1.4, at: [0.6, 0.4, -0.3] } },
    ],
    credit: { name: "Boom Box", by: "Microsoft", licence: "CC0", url: `${source}BoomBox` },
  },
  helmet: {
    home: { az: 0.5, el: 0.16, tall: 2.531, at: [0, 0, 0] },
    parts: [
      { name: "Goggles", note: "Lenses scratched, not cracked.", icon: EyeglassesIcon, point: [0.2, 0.6, 0.36], view: { az: 0.35, el: 0.08, tall: 0.95, at: [0, 0.55, 0.1] } },
      { name: "Earphone", note: "Wired. Not tested.", icon: HeadphonesIcon, point: [0.42, 0.5, -0.12], view: { az: 1.5, el: 0.05, tall: 0.9, at: [0.1, 0.5, 0] } },
      { name: "Air hose", note: "Rubber still soft, no holes.", icon: WindIcon, point: [0.28, -0.42, 0.4], view: { az: 0.7, el: 0.05, tall: 1.1, at: [0.05, -0.35, 0.2] } },
      { name: "Brass plate", note: "Left blank, for the name of a pilot.", icon: TagIcon, point: [0, -0.86, 0.53], view: { az: 0.05, el: 0.25, tall: 0.8, at: [0, -0.75, 0.3] } },
    ],
    credit: { name: "Flight Helmet", by: "Gary Hsu", licence: "CC0", url: `${source}FlightHelmet` },
  },
  "bronze-lamp": {
    home: { az: 0.3, el: 0.16, tall: 2.24, at: [0, 0, 0] },
    parts: [
      { name: "Flower shade", note: "Frosted glass, one petal chipped.", icon: FlowerIcon, point: [-0.23, 0.27, 0.17], view: { az: -0.1, el: -0.05, tall: 0.95, at: [-0.2, 0.35, 0] } },
      { name: "Stem", note: "Cast in one piece, like a vine.", icon: LeafIcon, point: [0.57, 0.2, 0.05], view: { az: 0.7, el: 0.05, tall: 1.2, at: [0.3, 0.2, 0] } },
      { name: "Foot", note: "Felt underneath is new.", icon: CubeIcon, point: [-0.1, -0.88, 0.12], view: { az: 0.3, el: 0.4, tall: 0.9, at: [-0.05, -0.75, 0] } },
    ],
    credit: { name: "Lights Punctual Lamp", by: "DGG", licence: "CC BY 4.0, simplified and compressed", url: `${source}LightsPunctualLamp` },
  },
};
