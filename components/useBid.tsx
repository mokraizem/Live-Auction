"use client";

import { useState } from "react";
import type { Refusal } from "../lib/messages.ts";
import { PaddleDialog } from "./PaddleDialog.tsx";
import { useSaleroom } from "./Saleroom.tsx";

const refusals: Record<Refusal | "no-answer", string> = {
  invalid: "That bid did not make sense to the server. Reload the page and try again.",
  "slow-down": "That was a lot of bids at once. Wait a second.",
  "signed-out": "Your session ended. Reload the page to join again.",
  "no-paddle": "Pick a paddle first.",
  "paddle-taken": "That paddle is taken.",
  "has-paddle": "You already have a paddle.",
  "not-found": "This lot is gone. Reload the page.",
  closed: "Too late, the lot has closed.",
  "too-low": "Someone was faster. The price has gone up.",
  "not-allowed": "Admins run the sale, so they cannot bid.",
  "no-picture": "It has no picture yet.",
  leading: "You already hold the top bid.",
  failed: "The server could not save that bid. Try again.",
  "no-answer": "No answer from the server. Check the latest bids before you try again.",
};

type Offer = { lot: number; cents: number };

/** Bidding from anywhere on the site. The first bid asks for a paddle: show `dialog` somewhere. */
export function useBid() {
  const { socket, me, setMe } = useSaleroom();
  const [asking, setAsking] = useState<Offer | "paddle">(); // what waits for a paddle: a bid, or nothing yet
  const [waiting, setWaiting] = useState<number>(); // the lot a bid is on its way to
  const [problem, setProblem] = useState<{ lot: number; text: string }>();

  /** If no answer comes it sends the same bid again: the id makes sure it counts once. */
  async function ask(offer: Offer): Promise<Refusal | "no-answer" | undefined> {
    const message = { id: crypto.randomUUID(), ...offer };
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const reply = await socket!.timeout(4000).emitWithAck("bid:place", message);
        return reply.ok ? undefined : reply.reason;
      } catch {} // timed out
    }
    return "no-answer";
  }

  async function send(offer: Offer) {
    setWaiting(offer.lot);
    setProblem(undefined);
    const refused = await ask(offer);
    setWaiting(undefined);
    if (refused) setProblem({ lot: offer.lot, text: refusals[refused] });
  }

  return {
    bid: (lot: number, cents: number) => (me ? void send({ lot, cents }) : setAsking({ lot, cents })),
    askPaddle: () => setAsking("paddle"),
    waiting,
    problemWith: (lot: number) => (problem?.lot === lot ? problem.text : undefined),
    dialog: asking && (
      <PaddleDialog
        bidCents={asking === "paddle" ? undefined : asking.cents}
        onClose={() => setAsking(undefined)}
        onDone={(joined) => {
          setMe(joined);
          setAsking(undefined);
          if (asking !== "paddle") send(asking);
        }}
      />
    ),
  };
}
