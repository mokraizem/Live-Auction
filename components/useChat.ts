"use client";

import { useEffect, useRef, useState } from "react";
import type { ChatMessage, Reaction, Refusal, ServerEvents } from "../lib/messages.ts";
import { useSaleroom } from "./Saleroom.tsx";
import type { Said } from "./Stage.tsx";

const KEPT = 200;
const BUBBLE = 4500; // how long a message hangs over a paddle, in ms

/** The chat of one item. After a break it starts again from the server's list. */
export function useChat(item: string) {
  const { socket, connected } = useSaleroom();
  const [messages, setMessages] = useState<ChatMessage[]>([]); // oldest first
  const [said, setSaid] = useState<Said>();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    if (!socket || !connected) return;
    const heard: ServerEvents["chat:message"] = (news) => {
      if (news.item !== item) return;
      setMessages((all) => (all.some((m) => m.id === news.message.id) ? all : [...all, news.message].slice(-KEPT)));
      setSaid(news.message);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setSaid(undefined), BUBBLE);
    };
    const reacted: ServerEvents["chat:reactions"] = ({ id, reactions }) => setMessages((all) => all.map((m) => (m.id === id ? { ...m, reactions } : m)));
    const removed: ServerEvents["chat:removed"] = ({ id }) => setMessages((all) => all.filter((m) => m.id !== id));
    const cleared: ServerEvents["chat:cleared"] = (news) => news.item === item && setMessages([]);
    socket.on("chat:cleared", cleared).on("chat:removed", removed).on("chat:message", heard).on("chat:reactions", reacted);
    socket.emit("chat:join", { item }, (reply) => {
      if (reply.ok) setMessages(reply.messages);
    });
    return () => {
      clearTimeout(timer.current);
      socket.off("chat:cleared", cleared).off("chat:removed", removed).off("chat:message", heard).off("chat:reactions", reacted);
      if (socket.connected) socket.emit("chat:leave", { item }, () => {});
    };
  }, [socket, connected, item]);

  /** Without an answer it sends the same message again: the id makes sure it shows once. */
  async function send(text: string, reply: string | null): Promise<Refusal | "no-answer" | undefined> {
    const message = { id: crypto.randomUUID(), item, text, reply };
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const answer = await socket!.timeout(4000).emitWithAck("chat:send", message);
        return answer.ok ? undefined : answer.reason;
      } catch {} // timed out
    }
    return "no-answer";
  }

  const react = (id: string, reaction: Reaction, on: boolean) => socket?.emit("chat:react", { id, reaction, on }, () => {});

  return { messages, said, send, react };
}
