export type ClientEvents = {
  "clock:read": (reply: (serverTime: number) => void) => void;
};
