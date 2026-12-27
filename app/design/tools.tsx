"use client";

import { CheckIcon, CircleHalfIcon, MoonIcon, SunIcon } from "@phosphor-icons/react";
import { useState } from "react";
import styles from "./design.module.css";

const modes = [
  ["Auto", CircleHalfIcon],
  ["Light", SunIcon],
  ["Dark", MoonIcon],
] as const;

export function Appearance() {
  return (
    <fieldset className={styles.segments}>
      <legend>Appearance</legend>
      {modes.map(([name, Icon]) => (
        <label key={name} title={name}>
          <input
            type="radio"
            name="appearance"
            defaultChecked={name === "Auto"}
            onChange={() => {
              document.documentElement.style.colorScheme = name === "Auto" ? "" : name.toLowerCase();
            }}
          />
          <Icon size={22} weight="fill" aria-hidden />
          <span className="hidden">{name}</span>
        </label>
      ))}
    </fieldset>
  );
}

export function Corners() {
  const [pad, setPad] = useState(12);
  return (
    <div className={styles.corners}>
      <div className={styles.outer} style={{ padding: pad }}>
        <div style={{ borderRadius: Math.max(36 - pad, 0) }} />
      </div>
      <label>
        Padding {pad}, inner corner {Math.max(36 - pad, 0)}
        <input type="range" min="0" max="36" value={pad} onChange={(e) => setPad(Number(e.target.value))} />
      </label>
    </div>
  );
}

const colors = [
  ["--camera", "Cameras"],
  ["--radio", "Radios"],
  ["--lamp", "Lamps"],
  ["--toy", "Toys"],
  ["--flight", "Flying gear"],
  ["--you", "You: your paddle and bid button"],
  ["--leading", "You are leading"],
  ["--outbid", "You were outbid"],
  ["--closing", "Closing soon"],
  ["--ink", "Text"],
  ["--ink-2", "Secondary text"],
  ["--separator", "Separators"],
  ["--fill", "Plain buttons"],
  ["--surface", "Cards"],
  ["--page", "Page"],
] as const;

export function Colors() {
  const [copied, setCopied] = useState<string>();
  return (
    <ul className={styles.colors}>
      {colors.map(([token, use]) => (
        <li key={token}>
          <button type="button" onClick={() => navigator.clipboard.writeText(`var(${token})`).then(() => setCopied(token))}>
            <span style={{ background: `var(${token})` }}>{copied === token && <CheckIcon size={24} weight="bold" aria-hidden />}</span>
            {copied === token ? "Copied" : use}
          </button>
        </li>
      ))}
    </ul>
  );
}
