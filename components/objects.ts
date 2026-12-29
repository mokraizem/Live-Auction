import {
  AngleIcon, ApertureIcon, ArmchairIcon, ArrowsOutLineHorizontalIcon, BroadcastIcon, CheckerboardIcon, CircleIcon, CrownIcon, CubeIcon, DiscIcon, EyeglassesIcon, FeatherIcon, FlowerIcon, HandGrabbingIcon, HeadphonesIcon, LampIcon, LeafIcon, LightbulbIcon, LinkIcon, PlayIcon, RulerIcon, SketchLogoIcon, SpeakerHighIcon, TagIcon, WarningIcon, WindIcon, WrenchIcon,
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
  chess: {
    home: { az: 0.6, el: 0.5, tall: 2.581, at: [0, -0.306, 0] },
    parts: [
      { name: "Kings", note: "Glass tops, both crosses still on.", icon: CrownIcon, point: [-0.085, 0.191, 0.634], view: { az: 0.2, el: 0.2, tall: 0.7, at: [-0.05, 0.0, 0.6] } },
      { name: "Pawns", note: "All sixteen are there. One replaced long ago.", icon: CircleIcon, point: [0.1, -0.028, -0.063], view: { az: 0.9, el: 0.35, tall: 0.7, at: [0.1, -0.1, -0.1] } },
      { name: "Squares", note: "Two shades of marble, set flush.", icon: CheckerboardIcon, point: [0.151, -0.191, 0.221], view: { az: 0.5, el: 1.0, tall: 1.1, at: [0.1, -0.19, 0.1] } },
      { name: "Corner", note: "Chipped, and polished smooth again.", icon: WarningIcon, point: [0.96, -0.19, 0.96], view: { az: 0.8, el: 0.5, tall: 0.8, at: [0.8, -0.19, 0.8] } },
    ],
    credit: { name: "A Beautiful Game", by: "MaterialX Project and Ed Mackey", licence: "CC BY 4.0, simplified and compressed", url: `${source}ABeautifulGame` },
  },
  "wall-lamp": {
    home: { az: 0.55, el: 0.05, tall: 2.366, at: [0, -0.034, 0] },
    parts: [
      { name: "Shade", note: "Brushed copper, one shallow dent.", icon: LampIcon, point: [0.207, -0.297, 0.523], view: { az: 0.5, el: 0.15, tall: 1.2, at: [0, -0.2, 0.2] } },
      { name: "Bulb", note: "Clear glass with a long filament. Works.", icon: LightbulbIcon, point: [0.099, -0.623, 0.306], view: { az: 0.4, el: -0.15, tall: 0.8, at: [0, -0.5, 0.2] } },
      { name: "Joint", note: "Tilts and holds. Fresh washer inside.", icon: AngleIcon, point: [0.093, 0.609, 0.248], view: { az: 0.7, el: 0.1, tall: 0.8, at: [0.05, 0.55, 0.1] } },
      { name: "Wall plate", note: "Two screw holes, screws included.", icon: WrenchIcon, point: [0.208, 0.588, -0.68], view: { az: 0.6, el: 0.1, tall: 1.0, at: [0.05, 0.6, -0.6] } },
    ],
    credit: { name: "Anisotropy Barn Lamp", by: "Eric Chadwick", licence: "CC BY 4.0, simplified and compressed", url: `${source}AnisotropyBarnLamp` },
  },
  chair: {
    home: { az: 0.5, el: 0.14, tall: 2.193, at: [0, -0.104, 0] },
    parts: [
      { name: "Seat", note: "Springs firm, no sag.", icon: ArmchairIcon, point: [0.235, 0.032, 0.611], view: { az: 0.4, el: 0.5, tall: 1.4, at: [0.1, 0, 0.3] } },
      { name: "Pattern", note: "Woven, not printed. A little faded on the back.", icon: FlowerIcon, point: [0.147, 0.543, -0.356], view: { az: 0.2, el: 0.1, tall: 0.9, at: [0.1, 0.55, -0.35] } },
      { name: "Legs", note: "Solid walnut, one glued at the top.", icon: WarningIcon, point: [0.758, -0.535, 0.489], view: { az: 0.9, el: 0.05, tall: 1.2, at: [0.5, -0.5, 0.4] } },
    ],
    credit: { name: "Chair Damask Purplegold", by: "Eric Chadwick", licence: "CC BY 4.0, simplified and compressed", url: `${source}ChairDamaskPurplegold` },
  },
  "velvet-sofa": {
    home: { az: 0.35, el: 0.22, tall: 1.829, at: [0, -0.088, 0] },
    parts: [
      { name: "Velvet", note: "Brushed one way, no bald patches.", icon: FeatherIcon, point: [-0.39, 0.151, -0.308], view: { az: 0.1, el: 0.25, tall: 0.9, at: [-0.35, 0.1, -0.2] } },
      { name: "Long end", note: "Room to lie down. A drink was spilled here once.", icon: WarningIcon, point: [-0.729, 0.053, 0.248], view: { az: -0.3, el: 0.35, tall: 0.9, at: [-0.65, 0, 0.15] } },
      { name: "Legs", note: "Black steel with bright caps, all straight.", icon: WrenchIcon, point: [0.83, -0.197, 0.255], view: { az: 0.6, el: 0, tall: 0.8, at: [0.75, -0.2, 0.2] } },
    ],
    credit: { name: "Glam Velvet Sofa", by: "Eric Chadwick", licence: "CC BY 4.0, simplified and compressed", url: `${source}GlamVelvetSofa` },
  },
  "leather-sofa": {
    home: { az: 0.4, el: 0.16, tall: 1.845, at: [0, -0.059, 0] },
    parts: [
      { name: "Carving", note: "Cut by hand along the top rail.", icon: LeafIcon, point: [-0.012, 0.353, -0.245], view: { az: 0.1, el: 0.15, tall: 0.7, at: [0, 0.32, -0.24] } },
      { name: "Cushions", note: "Three seats and five pillows, covers wash.", icon: ArmchairIcon, point: [0.011, -0.069, 0.324], view: { az: 0.2, el: 0.35, tall: 1.0, at: [0, 0, 0.2] } },
      { name: "Arm", note: "Leather cracked where hands rested.", icon: WarningIcon, point: [0.853, 0.15, 0.31], view: { az: 0.7, el: 0.2, tall: 0.8, at: [0.8, 0.05, 0.25] } },
      { name: "Feet", note: "Turned wood, one worn lower.", icon: CubeIcon, point: [0.801, -0.37, 0.322], view: { az: 0.6, el: 0, tall: 0.6, at: [0.78, -0.33, 0.3] } },
    ],
    credit: { name: "Sheen Wood Leather Sofa", by: "Eric Chadwick and Fran Calvente", licence: "CC BY 4.0, simplified and compressed", url: `${source}SheenWoodLeatherSofa` },
  },
  teacup: {
    home: { az: 0.4, el: 0.3, tall: 1.768, at: [0, -0.051, 0] },
    parts: [
      { name: "Rim", note: "Gold line, rubbed thin on one side.", icon: WarningIcon, point: [-0.246, 0.441, -0.581], view: { az: 0.2, el: 0.6, tall: 1.1, at: [0, 0.35, 0] } },
      { name: "Flowers", note: "Painted by hand in one grey.", icon: FlowerIcon, point: [-0.032, 0.162, 0.633], view: { az: 0.0, el: 0.1, tall: 0.8, at: [0, 0.12, 0.4] } },
      { name: "Saucer", note: "Matches the cup. No chips.", icon: CircleIcon, point: [-0.734, -0.301, 0.312], view: { az: -0.6, el: 0.6, tall: 1.0, at: [-0.5, -0.3, 0.2] } },
    ],
    credit: { name: "Diffuse Transmission Teacup", by: "Poly Haven and Eric Chadwick", licence: "CC0", url: `${source}DiffuseTransmissionTeacup` },
  },
  corset: {
    home: { az: 0.4, el: 0.08, tall: 2.496, at: [0, -0.061, 0] },
    parts: [
      { name: "Choker", note: "Blue stone in brass, clasp works.", icon: SketchLogoIcon, point: [0.006, 0.867, 0.152], view: { az: 0.1, el: 0.1, tall: 0.6, at: [0, 0.82, 0.1] } },
      { name: "Hooks", note: "Four down the front, all original.", icon: WrenchIcon, point: [0.021, 0.056, 0.36], view: { az: 0.05, el: 0.05, tall: 0.9, at: [0, 0.05, 0.2] } },
      { name: "Side chains", note: "One link was mended.", icon: LinkIcon, point: [0.269, -0.095, 0.155], view: { az: 0.9, el: 0.05, tall: 0.8, at: [0.15, -0.05, 0.1] } },
      { name: "Stand", note: "Heavy base, turns by hand.", icon: CubeIcon, point: [0.163, -0.927, 0.386], view: { az: 0.4, el: 0.4, tall: 0.9, at: [0, -0.85, 0.1] } },
    ],
    credit: { name: "Corset", by: "Microsoft", licence: "CC0", url: `${source}Corset` },
  },
};
