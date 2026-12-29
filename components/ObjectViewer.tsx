"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import styles from "./ObjectViewer.module.css";
import { objects } from "./objects.ts";
import type { createViewer } from "./viewer.ts";

type Props = {
  item: string;
  alt: string;
  lift?: number; // px at the bottom to keep clear, for whole objects with people standing in front
  active: number | undefined;
  onActive: (part: number | undefined) => void;
};

const STEP = 0.35;
const keys: Record<string, [number, number]> = { ArrowLeft: [-STEP, 0], ArrowRight: [STEP, 0], ArrowUp: [0, STEP / 2], ArrowDown: [0, -STEP / 2] };

export function ObjectViewer({ item, alt, lift = 0, active, onActive }: Props) {
  const { home, parts } = objects[item]!;
  const canvas = useRef<HTMLCanvasElement>(null);
  const marks = useRef<(HTMLButtonElement | null)[]>([]);
  const viewer = useRef<Awaited<ReturnType<typeof createViewer>>>(undefined);
  const grab = useRef<{ x: number; y: number; at: number; speed: number }>(undefined);
  const [ready, setReady] = useState(false);

  // The still is already on screen. The 3D code (158 KB) and the model (at most 1.9 MB) come after it, and never on data saver.
  useEffect(() => {
    if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return;
    let gone = false;
    import("./viewer.ts")
      .then(({ createViewer }) =>
        createViewer(canvas.current!, `/models/${item}.glb`, home, lift, (project, az) => {
          parts.forEach((part, i) => {
            const mark = marks.current[i];
            if (!mark) return;
            const { x, y } = project(part.point);
            mark.style.translate = `${x}px ${y}px`;
            mark.style.opacity = Math.cos(az - part.view.az) > 0.1 ? "1" : "0"; // fades when it is round the back
          });
        }),
      )
      .then((made) => {
        if (gone) return made.destroy();
        viewer.current = made;
        setReady(true);
      })
      .catch((error: unknown) => console.warn("The 3D view could not start, so the picture stays.", error));
    return () => {
      gone = true;
      viewer.current?.destroy();
      viewer.current = undefined;
    };
  }, [item, home, parts, lift]);

  useEffect(() => {
    viewer.current?.show(active === undefined ? home : parts[active]!.view);
  }, [active, home, parts]);

  function move(e: PointerEvent) {
    const from = grab.current;
    if (!from) return;
    const dx = e.clientX - from.x;
    viewer.current?.turn(dx * -0.009, e.pointerType === "touch" ? 0 : (e.clientY - from.y) * 0.006);
    grab.current = { x: e.clientX, y: e.clientY, at: e.timeStamp, speed: dx / Math.max(1, e.timeStamp - from.at) };
  }

  function release(e: PointerEvent) {
    const from = grab.current;
    grab.current = undefined;
    if (from && e.timeStamp - from.at < 60) viewer.current?.turn(from.speed * -1.4, 0); // let go while moving and it coasts
  }

  return (
    <div data-object className={`${styles.viewer} ${ready ? styles.ready : ""}`}>
      <Image src={`/lots/${item}.webp`} alt={alt} width={1200} height={900} sizes="(min-width: 1024px) 60vw, 100vw" preload fetchPriority="high" draggable={false} style={lift ? { height: `calc(100% - ${lift}px)`, objectFit: "contain" } : undefined} />
      <canvas
        ref={canvas}
        role="application"
        aria-label={`${alt}. Turn it with the arrow keys.`}
        tabIndex={ready ? 0 : -1}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          grab.current = { x: e.clientX, y: e.clientY, at: e.timeStamp, speed: 0 };
        }}
        onPointerMove={move}
        onPointerUp={release}
        onPointerCancel={() => (grab.current = undefined)}
        onDoubleClick={() => onActive(active === undefined ? 0 : undefined)}
        onKeyDown={(e: KeyboardEvent) => {
          const turn = keys[e.key];
          if (!turn) return;
          e.preventDefault();
          viewer.current?.turn(...turn);
        }}
      />
      {parts.map(({ name, icon: Icon }, i) => (
        <button
          key={name}
          ref={(el) => {
            marks.current[i] = el;
          }}
          type="button"
          className={styles.mark}
          aria-label={name}
          aria-pressed={active === i}
          disabled={!ready}
          onClick={() => onActive(active === i ? undefined : i)}
        >
          <Icon size={18} weight="bold" aria-hidden />
          <span aria-hidden="true">{name}</span>
        </button>
      ))}
    </div>
  );
}
