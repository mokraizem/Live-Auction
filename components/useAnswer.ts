"use client";

import { useCallback, useEffect, useState } from "react";
import type { ClientEvents } from "../lib/messages.ts";
import { useSaleroom, type Answer } from "./Saleroom.tsx";

/** Asks the server when the page opens, after a break, and whenever the message changes or `again` is called. The last part changes the answer here, for what this page did itself. */
export function useAnswer<E extends keyof ClientEvents>(event: E, message: Parameters<ClientEvents[E]>[0]) {
  const { socket, connected } = useSaleroom();
  const [answer, setAnswer] = useState<Extract<Answer<E>, { ok: true }>>();
  const key = JSON.stringify(message);

  const again = useCallback(() => {
    if (!socket || !connected) return;
    let old = false;
    (socket as unknown as { emit: (event: string, message: unknown, reply: (r: Answer<E>) => void) => void }).emit(event, JSON.parse(key), (reply) => {
      if (!old && reply.ok) setAnswer(reply as never);
    });
    return () => {
      old = true;
    };
  }, [socket, connected, event, key]);

  useEffect(() => again(), [again]);
  return [answer, again, setAnswer] as const;
}
