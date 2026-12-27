"use client";

import { useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import type { ClientEvents } from "../lib/messages.ts";
import button from "./button.module.css";

type ClientSocket = Socket<Record<string, never>, ClientEvents>;

export function Connection() {
  const socket = useRef<ClientSocket>(null);
  const [connected, setConnected] = useState(false);
  const [delay, setDelay] = useState<number>();

  function measure() {
    const sent = performance.now();
    socket.current?.emit("clock:read", () => setDelay(Math.round(performance.now() - sent)));
  }

  useEffect(() => {
    const s: ClientSocket = io({ transports: ["websocket"] });
    socket.current = s;
    s.on("connect", () => {
      setConnected(true);
      measure();
    });
    s.on("disconnect", () => {
      setConnected(false);
      setDelay(undefined);
    });
    return () => {
      s.disconnect();
    };
  }, []);

  return (
    <button type="button" className={button.button} onClick={measure} disabled={!connected} title="Measure the delay again">
      <span role="status">{connected ? "Connected to the saleroom" : "Connecting to the saleroom…"}</span>
      {delay !== undefined && <span>, {delay} ms</span>}
    </button>
  );
}
