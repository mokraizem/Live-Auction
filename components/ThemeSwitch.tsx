"use client";

import { MoonIcon, SunIcon } from "@phosphor-icons/react";
import button from "./button.module.css";
import styles from "./ThemeSwitch.module.css";

const calm = "(prefers-reduced-motion: reduce)";
const night = "(prefers-color-scheme: dark)";

/** Until someone presses it, the site looks as their computer does. The cookie lets the server send the right look at once. */
function flip() {
  const { dataset } = document.documentElement;
  const theme = (dataset.theme ?? (matchMedia(night).matches ? "dark" : "light")) === "dark" ? "light" : "dark";
  document.cookie = `theme=${theme}; path=/; max-age=31536000; samesite=lax`;
  const change = () => void (dataset.theme = theme);
  if (matchMedia(calm).matches || !document.startViewTransition) change();
  else document.startViewTransition(change); // the two looks fade over
}

export const ThemeSwitch = () => (
  <button type="button" className={`${button.button} ${button.round} ${styles.switch}`} onClick={flip} aria-label="Switch between light and dark" title="Light or dark">
    <MoonIcon size={22} weight="fill" aria-hidden className={styles.moon} />
    <SunIcon size={22} weight="fill" aria-hidden className={styles.sun} />
  </button>
);
