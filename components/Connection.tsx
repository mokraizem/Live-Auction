"use client";

import { useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import type { ClientEvents, ServerEvents } from "../lib/messages.ts";
import button from "./button.module.css";

type ClientSocket = Socket<ServerEvents, ClientEvents>;

export function Connection() {
  const socket = useRef<ClientSocket>(null);
  const [connected, setConnected] = useState(false);
  const [delay, setDelay] = useState<number>();

  function measure() {
    const sent = performance.now();
    socket.current?.emit("clock:read", {}, () => setDelay(Math.round(performance.now() - sent)));
  }

  useEffect(() => {
    const s: ClientSocket = io({ transports: ["websocket"], autoConnect: false });
    socket.current = s;
    // The server only opens a socket for a visitor with a session, so ask for one first.
    const session = () => fetch("/session", { method: "POST" });
    let left = false;
    session()
      .catch(() => {}) // the socket keeps trying, and asks again below
      .then(() => {
        if (!left) s.connect();
      });
    s.on("connect_error", () => void session().catch(() => {}));
    s.on("connect", () => {
      setConnected(true);
      measure();
    });
    s.on("disconnect", () => {
      setConnected(false);
      setDelay(undefined);
    });
    return () => {
      left = true;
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
