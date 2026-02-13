"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect } from "react";
import { Chat } from "@/components/chat";
import { DEFAULT_CHAT_MODEL } from "@/lib/ai/models";
import { useChatStore } from "@/lib/chat-store";

export default function ChatPage() {
  const params = useParams();
  const router = useRouter();
  const { getChat } = useChatStore();

  const id = params.id as string;
  const chat = getChat(id);

  useEffect(() => {
    if (!chat) {
      router.replace("/");
    }
  }, [chat, router]);

  if (!chat) {
    return <div className="flex h-dvh" />;
  }

  return (
    <Chat
      id={chat.id}
      initialChatModel={chat.model || DEFAULT_CHAT_MODEL}
      initialMessages={chat.messages}
      key={chat.id}
    />
  );
}
