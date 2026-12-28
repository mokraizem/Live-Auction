"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { io, type Socket } from "socket.io-client";
import type { Bidder, ClientEvents, ServerEvents } from "../lib/messages.ts";

export type ClientSocket = Socket<ServerEvents, ClientEvents>;

type Room = {
  socket: ClientSocket | undefined;
  connected: boolean;
  me: Bidder | null;
  setMe: (me: Bidder) => void;
  offset: number; // server clock minus this computer's clock, in ms
  delay: number | undefined; // there and back, in ms
  measure: () => void;
  cut: (ms: number) => void; // drops the connection, and comes back after a while
};

const Context = createContext<Room | undefined>(undefined);

export const useSaleroom = () => useContext(Context)!;

/** One session and one socket for the whole site, kept while you move between pages. */
export function Saleroom({ children }: { children: ReactNode }) {
  const [socket, setSocket] = useState<ClientSocket>();
  const [connected, setConnected] = useState(false);
  const [me, setMe] = useState<Bidder | null>(null);
  const [clock, setClock] = useState<{ offset: number; delay?: number }>({ offset: 0 });

  const cut = useRef<Room["cut"]>(() => {});

  function measure(s = socket) {
    const sent = Date.now();
    s?.emit("clock:read", {}, (reply) => {
      if (!reply.ok) return;
      const delay = Date.now() - sent;
      setClock({ offset: Math.round(reply.now + delay / 2 - Date.now()), delay });
    });
  }

  useEffect(() => {
    const s: ClientSocket = io({ transports: ["websocket"], autoConnect: false });
    let left = false;
    let retry: ReturnType<typeof setTimeout>;

    // The server only opens a socket for a visitor with a session, so ask for one first.
    async function enter() {
      try {
        const res = await fetch("/session", { method: "POST" });
        if (!res.ok) throw new Error(`session answered ${res.status}`);
        const { me } = (await res.json()) as { me: Bidder | null };
        if (left) return;
        setMe(me);
        s.connect();
      } catch {
        if (!left) retry = setTimeout(enter, 3000);
      }
    }

    s.on("connect", () => {
      setConnected(true);
      measure(s);
    });
    s.on("disconnect", (reason) => {
      setConnected(false);
      // The server ended it, so the session may be over. The library does not retry this by itself.
      if (reason === "io server disconnect") retry = setTimeout(enter, 3000);
    });
    s.on("connect_error", () => {
      s.disconnect(); // stop its own retries, which would use the same dead session
      clearTimeout(retry);
      retry = setTimeout(enter, 1500);
    });

    cut.current = (ms) => {
      clearTimeout(retry);
      s.disconnect();
      retry = setTimeout(enter, ms);
    };

    setSocket(s);
    enter();
    return () => {
      left = true;
      clearTimeout(retry);
      s.disconnect();
    };
  }, []);

  return <Context value={{ socket, connected, me, setMe, offset: clock.offset, delay: clock.delay, measure: () => measure(), cut: (ms) => cut.current(ms) }}>{children}</Context>;
}
