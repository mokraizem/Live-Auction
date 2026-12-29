import { ChatsCircleIcon, GaugeIcon, GavelIcon, UsersIcon } from "@phosphor-icons/react/dist/ssr";

export const tabs = {
  overview: { name: "Overview", icon: GaugeIcon },
  lots: { name: "Lots", icon: GavelIcon },
  people: { name: "People", icon: UsersIcon },
  chat: { name: "Chat", icon: ChatsCircleIcon },
};
export type Tab = keyof typeof tabs;
