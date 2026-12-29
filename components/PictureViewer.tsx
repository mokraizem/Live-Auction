"use client";

import { useState } from "react";
import styles from "./PictureViewer.module.css";
import { Picture } from "./Picture.tsx";

/** For a lot with a picture and no 3D object: double-click to come closer, then move to look around. */
export function PictureViewer({ src, alt }: { src: string; alt: string }) {
  const [near, setNear] = useState(false);
  const [at, setAt] = useState("50% 50%");
  return (
    <button
      type="button"
      data-object
      className={styles.viewer}
      aria-pressed={near}
      aria-label={near ? "Step back" : `Look closer at ${alt}`}
      onClick={(e) => e.detail === 0 && setNear(!near)} // Enter or space
      onDoubleClick={() => setNear(!near)}
      onPointerMove={(e) => {
        const box = e.currentTarget.getBoundingClientRect();
        setAt(`${((e.clientX - box.left) / box.width) * 100}% ${((e.clientY - box.top) / box.height) * 100}%`);
      }}
    >
      <Picture src={src} alt={alt} width={1200} height={900} preload fetchPriority="high" draggable={false} style={{ scale: near ? 2.4 : 1, transformOrigin: at }} />
    </button>
  );
}
