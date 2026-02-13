"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ChatHeader } from "@/components/chat-header";
import { useAuth } from "@/lib/auth-context";
import { useChatStore } from "@/lib/chat-store";
import type { ChatMessage } from "@/lib/types";
import { generateUUID } from "@/lib/utils";
import { AuthSetup } from "./auth-setup";
import { Messages } from "./messages";
import { MultimodalInput } from "./multimodal-input";
import { toast } from "./toast";

export function Chat({
  id,
  initialMessages,
  initialChatModel,
}: {
  id: string;
  initialMessages: ChatMessage[];
  initialChatModel: string;
}) {
  const router = useRouter();
  const { isAuthenticated, getAuthHeader } = useAuth();
  const { addOrUpdateChat } = useChatStore();

  useEffect(() => {
    const handlePopState = () => {
      router.refresh();
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [router]);

  const [input, setInput] = useState<string>("");
  const [currentModelId, setCurrentModelId] = useState(initialChatModel);
  const currentModelIdRef = useRef(currentModelId);

  useEffect(() => {
    currentModelIdRef.current = currentModelId;
  }, [currentModelId]);

  const {
    messages,
    setMessages,
    sendMessage,
    status,
    stop,
    regenerate,
  } = useChat<ChatMessage>({
    id,
    messages: initialMessages,
    generateId: generateUUID,
    transport: new DefaultChatTransport({
      api: "/api/chat",
      fetch: async (input, init) => {
        const authToken = getAuthHeader();
        const headers = new Headers(
          init?.headers as HeadersInit | undefined
        );
        if (authToken) {
          headers.set("x-auth-token", authToken);
        }
        return fetch(input, { ...init, headers });
      },
      prepareSendMessagesRequest(request) {
        const lastMessage = request.messages.at(-1);
        return {
          body: {
            id: request.id,
            message: lastMessage,
            selectedChatModel: currentModelIdRef.current,
            ...request.body,
          },
        };
      },
    }),
    onFinish: () => {
      // Will be saved via the effect below
    },
    onError: (error) => {
      toast({
        type: "error",
        description: error.message || "An error occurred",
      });
    },
  });

  // Save to in-memory store whenever messages change and chat has content
  useEffect(() => {
    if (messages.length >= 2) {
      const firstUserMsg = messages.find((m) => m.role === "user");
      const titleText = firstUserMsg?.parts
        ?.filter((p) => p.type === "text")
        .map((p) => (p as { type: "text"; text: string }).text)
        .join("")
        .slice(0, 50) || "New Chat";

      addOrUpdateChat({
        id,
        title: titleText,
        model: currentModelIdRef.current,
        messages,
        createdAt: new Date(),
      });
    }
  }, [messages, id, addOrUpdateChat]);

  const searchParams = useSearchParams();
  const query = searchParams.get("query");

  const [hasAppendedQuery, setHasAppendedQuery] = useState(false);

  useEffect(() => {
    if (query && !hasAppendedQuery) {
      sendMessage({
        role: "user" as const,
        parts: [{ type: "text", text: query }],
      });

      setHasAppendedQuery(true);
      window.history.replaceState({}, "", `/chat/${id}`);
    }
  }, [query, sendMessage, hasAppendedQuery, id]);

  if (!isAuthenticated) {
    return <AuthSetup />;
  }

  return (
    <div className="overscroll-behavior-contain flex h-dvh min-w-0 touch-pan-y flex-col bg-background">
      <ChatHeader chatId={id} />

      <Messages
        chatId={id}
        messages={messages}
        regenerate={regenerate}
        setMessages={setMessages}
        status={status}
      />

      <div className="sticky bottom-0 z-1 mx-auto flex w-full max-w-4xl gap-2 border-t-0 bg-background px-2 pb-3 md:px-4 md:pb-4">
        <MultimodalInput
          chatId={id}
          input={input}
          messages={messages}
          onModelChange={setCurrentModelId}
          selectedModelId={currentModelId}
          sendMessage={sendMessage}
          setInput={setInput}
          setMessages={setMessages}
          status={status}
          stop={stop}
        />
      </div>
    </div>
  );
}
