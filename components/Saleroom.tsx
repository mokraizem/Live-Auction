"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { io, type Socket } from "socket.io-client";
import type { Account, Bidder, ClientEvents, Reply, ServerEvents } from "../lib/messages.ts";

export type ClientSocket = Socket<ServerEvents, ClientEvents>;

/** What the server answers to one kind of message. */
export type Answer<E extends keyof ClientEvents> = Parameters<Parameters<ClientEvents[E]>[1]>[0];

type Room = {
  socket: ClientSocket | undefined;
  connected: boolean;
  me: Bidder | null;
  setMe: (me: Bidder) => void;
  account: Account | null | undefined; // undefined until the server has said
  blocked: boolean;
  renew: () => void; // after signing in or changing something about yourself
  signOut: () => Promise<void>;
  ask: <E extends keyof ClientEvents>(event: E, message: Parameters<ClientEvents[E]>[0]) => Promise<Answer<E>>;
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
  const [account, setAccount] = useState<Account | null>();
  const [blocked, setBlocked] = useState(false);
  const [clock, setClock] = useState<{ offset: number; delay?: number }>({ offset: 0 });

  const router = useRouter();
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
    const s: ClientSocket = io({ transports: ["websocket"], autoConnect: false, reconnectionDelay: 300 });
    let left = false;
    let retry: ReturnType<typeof setTimeout>;

    // The server only opens a socket for a visitor with a session, so ask for one first.
    async function enter() {
      try {
        const res = await fetch("/session", { method: "POST" });
        if (left) return;
        setBlocked(res.status === 403);
        if (!res.ok) throw new Error(`session answered ${res.status}`);
        const { me, account } = (await res.json()) as { me: Bidder | null; account: Account | null };
        if (left) return;
        setMe(me);
        setAccount(account);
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

    // A tab nobody looks at for ten minutes lets go of its connection, and picks everything up again when it is opened.
    let hidden: ReturnType<typeof setTimeout>;
    const looked = () => {
      clearTimeout(hidden);
      if (document.hidden) {
        hidden = setTimeout(() => {
          clearTimeout(retry);
          s.disconnect();
        }, 600_000);
      } else if (!s.active) {
        clearTimeout(retry);
        enter();
      }
    };
    document.addEventListener("visibilitychange", looked);

    setSocket(s);
    enter();
    return () => {
      document.removeEventListener("visibilitychange", looked);
      clearTimeout(hidden);
      left = true;
      clearTimeout(retry);
      s.disconnect();
    };
  }, []);

  const renew = () => cut.current(0);

  async function signOut() {
    router.push("/");
    await fetch("/session", { method: "DELETE" }).catch(() => {});
    renew();
  }

  const ask: Room["ask"] = async (event, message) => {
    try {
      return (await (socket!.timeout(5000) as unknown as { emitWithAck: (event: string, message: unknown) => Promise<unknown> }).emitWithAck(event, message)) as never;
    } catch {
      return { ok: false, reason: "failed" } satisfies Reply as never;
    }
  };

  return <Context value={{ socket, connected, me, setMe, account, blocked, renew, signOut, ask, offset: clock.offset, delay: clock.delay, measure: () => measure(), cut: (ms) => cut.current(ms) }}>{children}</Context>;
}
