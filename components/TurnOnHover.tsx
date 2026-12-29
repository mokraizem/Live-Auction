"use client";

import { useRef, type PointerEvent } from "react";
import { Picture } from "./Picture.tsx";
import styles from "./TurnOnHover.module.css";

const FRAMES = 24;
const COLS = 6;
const ROWS = FRAMES / COLS;

type Props = { src: string; alt: string; sizes: string; zoom?: number };

/** Moving the mouse across the object turns it once around. The 24 views load on first touch, about 200 KB. */
export function TurnOnHover({ src, alt, sizes, zoom = 1 }: Props) {
  const views = useRef<HTMLDivElement>(null);
  const from = useRef<number>(undefined);
  const loaded = useRef(false);

  function enter(e: PointerEvent) {
    from.current = e.clientX;
    if (loaded.current || !src.startsWith("/lots/")) return; // an uploaded picture has only the one view
    const turns = src.replace(".webp", "-turn.webp");
    const sheet = new Image();
    sheet.src = turns;
    sheet.decode().then(() => {
      loaded.current = true;
      if (views.current) views.current.style.backgroundImage = `url(${turns})`;
    }, () => {});
  }

  function move(e: PointerEvent<HTMLDivElement>) {
    if (from.current === undefined || !loaded.current || !views.current) return;
    const turned = Math.round(((from.current - e.clientX) / e.currentTarget.clientWidth) * FRAMES);
    const frame = ((turned % FRAMES) + FRAMES) % FRAMES;
    views.current.style.backgroundPosition = `${((frame % COLS) / (COLS - 1)) * 100}% ${(Math.floor(frame / COLS) / (ROWS - 1)) * 100}%`;
    views.current.parentElement!.dataset.turning = "";
  }

  function leave() {
    from.current = undefined;
    delete views.current?.parentElement!.dataset.turning;
  }

  return (
    <div className={styles.well} onPointerEnter={enter} onPointerMove={move} onPointerLeave={leave} onPointerCancel={leave}>
      <div className={styles.object} style={{ ["--zoom" as string]: zoom }}>
        <Picture src={src} alt={alt} width={1200} height={900} sizes={sizes} draggable={false} />
        <div ref={views} className={styles.views} aria-hidden="true" />
      </div>
    </div>
  );
}
