"use client";

import { WifiHighIcon, WifiSlashIcon } from "@phosphor-icons/react";
import button from "./button.module.css";
import { useSaleroom } from "./Saleroom.tsx";

export function Connection() {
  const { connected, delay, measure } = useSaleroom();
  const Icon = connected ? WifiHighIcon : WifiSlashIcon;
  return (
    <button type="button" className={button.button} onClick={measure} disabled={!connected} title="Measure the delay again">
      <Icon size={20} weight="bold" aria-hidden />
      <span>
        <span role="status">{connected ? "Connected to the saleroom" : "Connecting to the saleroom…"}</span>
        {connected && delay !== undefined && `, ${delay} ms`}
      </span>
    </button>
  );
}
