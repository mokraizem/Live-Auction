import { ArrowUpRightIcon } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import Image from "next/image";
import mark from "../icon.svg";
import { Saleroom } from "./Saleroom.tsx";
import { Appearance, Colors, Corners } from "./tools.tsx";
import styles from "./design.module.css";

export const metadata: Metadata = { title: "Design, Live Auction", robots: { index: false } };

const type = [
  ["--large-title", "Large title, 34 on 41", "Folding plate camera"],
  ["--title-1", "Title 1, 28 on 34", "In the room now"],
  ["--title-2", "Title 2, 22 on 28", "Sold to paddle 88"],
  ["--title-3", "Title 3, 20 on 25", "Lens"],
  ["--headline", "Headline, 17 on 22", "Stained glass table lamp"],
  ["--body", "Body, 17 on 22", "The leather folds evenly, with no light leaks."],
  ["--subhead", "Subhead, 15 on 20", "Shutter sticks at slow speeds"],
  ["--footnote", "Footnote, 13 on 18", "Play money. Nothing here is for sale."],
] as const;

const source = "https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/";
const credits = [
  ["Antique Camera", "Maximillan Kamps, UX3D", "AntiqueCamera", "CC0"],
  ["Boom Box", "Microsoft", "BoomBox", "CC0"],
  ["Toy Car", "Guido Odendahl and Eric Chadwick", "ToyCar", "CC0"],
  ["Flight Helmet", "Gary Hsu", "FlightHelmet", "CC0"],
  ["Lantern", "Microsoft and Frank Galligan", "Lantern", "CC0"],
  ["Lights Punctual Lamp", "DGG", "LightsPunctualLamp", "CC BY 4.0, rendered as pictures"],
  ["Stained Glass Lamp", "Wayfair and Eric Chadwick", "StainedGlassLamp", "CC BY 4.0, rendered as pictures"],
] as const;

export default function Design() {
  return (
    <>
      <header className={styles.header}>
        <span className={styles.name}>
          <Image src={mark} alt="" width={28} height={28} unoptimized />
          Live Auction
        </span>
        <Appearance />
      </header>

      <main className={styles.main}>
        <Saleroom />

        <section>
          <h2>Color</h2>
          <p>Five papers for five kinds of object, and four colors that each say one thing. Click one to copy its name.</p>
          <Colors />
        </section>

        <section className={styles.kit}>
          <div>
            <h2>Type</h2>
            <dl className={styles.type}>
              {type.map(([token, label, sample]) => (
                <div key={token}>
                  <dt>{label}</dt>
                  <dd style={{ font: `var(${token})` }}>{sample}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div>
            <h2>Corners</h2>
            <p>The inner corner is the outer corner minus the padding, so both curves share a center.</p>
            <Corners />
          </div>
        </section>

        <footer className={styles.credits}>
          <h2>Who made the objects</h2>
          <ul>
            {credits.map(([name, by, path, licence]) => (
              <li key={path}>
                <a href={source + path}>
                  {name}
                  <ArrowUpRightIcon size={16} weight="bold" aria-hidden />
                </a>
                {by}. {licence}
              </li>
            ))}
          </ul>
        </footer>
      </main>
    </>
  );
}
