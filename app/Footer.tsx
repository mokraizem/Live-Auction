"use client";

import { ArrowUpRightIcon, DesktopIcon, EnvelopeSimpleIcon, GithubLogoIcon, HardDrivesIcon, PhoneIcon, ScissorsIcon, WifiHighIcon } from "@phosphor-icons/react";
import { animate } from "animejs/animation";
import { useEffect, useRef, useState } from "react";
import button from "../components/button.module.css";
import { objects } from "../components/objects.ts";
import { useSaleroom } from "../components/Saleroom.tsx";
import type { LotSummary } from "../lib/messages.ts";
import styles from "./home.module.css";

const contacts = [
  { name: "Call", href: "tel:+970593661876", icon: PhoneIcon },
  { name: "Send an email", href: "mailto:kraizemmo@gmail.com", icon: EnvelopeSimpleIcon },
  { name: "GitHub profile", href: "https://github.com/mokraizem", icon: GithubLogoIcon },
];

const AWAY = 6000; // how long "Cut my connection" lasts

/** Bids that arrived between two looks at the board. */
function missed(before: LotSummary[], after: LotSummary[]) {
  return after.reduce((sum, lot) => {
    const old = before.find((b) => b.item === lot.item);
    return sum + lot.bids - (old?.lot === lot.lot ? old.bids : 0);
  }, 0);
}

type Props = { lots: LotSummary[]; reads: number }; // reads: how often the server has sent the whole board

export function Footer({ lots, reads }: Props) {
  const { connected, delay, measure, cut } = useSaleroom();
  const dot = useRef<HTMLSpanElement>(null);
  const before = useRef<{ lots: LotSummary[]; reads: number; at: number }>(undefined);
  const [story, setStory] = useState<string>();

  // There and back once for every measurement, at a tenth of the real speed so it can be seen.
  useEffect(() => {
    if (delay === undefined || !connected || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const trip = animate(dot.current!, { translateX: ["0%", "100%", "0%"], duration: Math.min(3000, Math.max(500, delay * 10)), ease: "inOutQuad" });
    return () => {
      trip.revert();
    };
  }, [delay, connected]);

  useEffect(() => {
    const was = before.current;
    if (!was || reads === was.reads) return;
    before.current = undefined;
    const bids = missed(was.lots, lots);
    setStory(
      `Back after ${Math.round((Date.now() - was.at) / 1000)} seconds. The server sent every lot again, ${
        bids ? `with ${bids === 1 ? "the bid" : `the ${bids} bids`} you missed` : "and nothing had changed"
      }.`,
    );
  }, [reads]);

  function snip() {
    before.current = { lots, reads, at: Date.now() };
    setStory(undefined);
    cut(AWAY);
  }

  return (
    <footer className={styles.footer}>
      <section>
        <h2>Your line to the saleroom</h2>
        <p>Every price on this page comes over one connection. Cut it and see what the page does.</p>
        <div className={styles.wire} data-cut={!connected || undefined}>
          <DesktopIcon size={32} weight="fill" aria-hidden />
          <button type="button" onClick={measure} disabled={!connected} title="Click to measure again">
            <span ref={dot} className={styles.dot} />
            <span className={styles.delay}>{!connected ? "No connection" : delay === undefined ? "Measuring" : `${delay} ms there and back`}</span>
          </button>
          <HardDrivesIcon size={32} weight="fill" aria-hidden />
        </div>
        <div className={styles.tools}>
          <button type="button" className={button.button} disabled={!connected} onClick={measure}>
            <WifiHighIcon size={20} weight="bold" aria-hidden />
            Measure again
          </button>
          <button type="button" className={button.button} disabled={!connected} onClick={snip}>
            <ScissorsIcon size={20} weight="bold" aria-hidden />
            Cut my connection
          </button>
        </div>
        <p className={styles.story} role="status">
          {connected ? story : "The prices are the last ones heard, and bidding is off. The page is trying to get back in."}
        </p>
      </section>

      <section>
        <h2>Who made the objects</h2>
        <ul>
          {Object.values(objects).map(({ credit }) => (
            <li key={credit.url}>
              <a href={credit.url}>
                {credit.name}
                <ArrowUpRightIcon size={16} weight="bold" aria-hidden />
              </a>
              {credit.by}. {credit.licence}
            </li>
          ))}
        </ul>
      </section>

      <div className={styles.last}>
        <p>
          <strong>© {new Date().getFullYear()} Eng. mokraizem</strong>
          Play money. Nothing here is for sale. <a href="https://github.com/mokraizem/Live-Auction">See the source code</a>
        </p>
        <nav aria-label="Contact Eng. mokraizem">
          {contacts.map(({ name, href, icon: Icon }) => (
            <a key={href} href={href} className={`${button.button} ${button.round}`} aria-label={name} title={name}>
              <Icon size={22} weight="fill" aria-hidden />
            </a>
          ))}
        </nav>
      </div>
    </footer>
  );
}
