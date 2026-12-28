"use client";

import { useEffect, useState } from "react";

export type Scroll = { gsap: typeof import("gsap").gsap; ScrollTrigger: typeof import("gsap/ScrollTrigger").ScrollTrigger };

export const isStill = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Smooth wheel scrolling, and GSAP for scenes that follow it. Both load once the page is idle: until then it scrolls the plain way. */
export function useScroll(): Scroll | undefined {
  const [scroll, setScroll] = useState<Scroll>();

  useEffect(() => {
    let gone = false;
    let end = () => {};

    async function begin() {
      const [{ gsap }, { ScrollTrigger }, { default: Lenis }] = await Promise.all([import("gsap"), import("gsap/ScrollTrigger"), import("lenis")]);
      if (gone) return;
      gsap.registerPlugin(ScrollTrigger);

      // It leaves touch alone, and with reduced motion it does not smooth anything.
      const lenis = new Lenis({ anchors: true, stopInertiaOnNavigate: true, prevent: (node) => node.tagName === "DIALOG" });
      lenis.on("scroll", ScrollTrigger.update);
      // One loop for both.
      const tick = (seconds: number) => lenis.raf(seconds * 1000);
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);

      // Bids and filters change how tall the page is, so the scenes find their places again.
      let timer: ReturnType<typeof setTimeout>;
      const resized = new ResizeObserver(() => {
        clearTimeout(timer);
        timer = setTimeout(() => ScrollTrigger.refresh(), 200);
      });
      resized.observe(document.body);

      end = () => {
        clearTimeout(timer);
        resized.disconnect();
        gsap.ticker.remove(tick);
        gsap.ticker.lagSmoothing(500, 33);
        lenis.destroy();
      };
      setScroll({ gsap, ScrollTrigger });
    }

    // Safari has no requestIdleCallback.
    const idles = "requestIdleCallback" in window;
    const idle = idles ? requestIdleCallback(begin, { timeout: 3000 }) : window.setTimeout(begin, 500);
    return () => {
      gone = true;
      if (idles) cancelIdleCallback(idle);
      else clearTimeout(idle);
      end();
    };
  }, []);

  return scroll;
}
