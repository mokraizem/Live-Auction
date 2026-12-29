import { ArrowFatLinesUpIcon, CheckFatIcon, ClockCountdownIcon, GavelIcon, HourglassHighIcon, HandPalmIcon, WifiSlashIcon, type Icon } from "@phosphor-icons/react";

export type LotStatus = "offline" | "open" | "leading" | "outbid" | "closing" | "sold" | "unsold" | "claim";

const looks: Record<LotStatus, { text: string; icon: Icon; color: string }> = {
  open: { text: "Open for bids", icon: HandPalmIcon, color: "--ink-2" },
  leading: { text: "You are leading", icon: CheckFatIcon, color: "--leading" },
  outbid: { text: "You were outbid", icon: ArrowFatLinesUpIcon, color: "--outbid" },
  closing: { text: "Closing soon", icon: HourglassHighIcon, color: "--closing" },
  unsold: { text: "Closed without a bid", icon: GavelIcon, color: "--ink-2" },
  claim: { text: "Waiting for the winner", icon: ClockCountdownIcon, color: "--closing" },
  offline: { text: "Reconnecting", icon: WifiSlashIcon, color: "--closing" },
  sold: { text: "Sold", icon: GavelIcon, color: "--ink-2" },
};

export function Status({ status }: { status: LotStatus }) {
  const { text, icon: Icon, color } = looks[status];
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 6, color: `var(${color})`, font: "var(--subhead)", fontWeight: 600 }}>
      <Icon size={18} weight="fill" aria-hidden />
      {text}
    </span>
  );
}
