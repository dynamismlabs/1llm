"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { nanoid } from "nanoid";
import { toast } from "sonner";
import type { ModelInfo } from "@/lib/proxy/models";
import type { ChatSession } from "@/lib/chat/storage";
import { useChatHistory } from "@/hooks/use-chat-history";
import { ChatMessages } from "./chat-messages";
import { ChatInput } from "./chat-input";
import { ChatHistoryPanel } from "./chat-history-panel";

export function ChatContainer() {
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [selectedModel, setSelectedModel] = useState("");
  const [activeChatId, setActiveChatId] = useState<string>(() => nanoid());
  const [initialMessages, setInitialMessages] = useState<ChatSession["messages"]>([]);
  const [input, setInput] = useState("");
  const { chats, save, remove, clearAll, load } = useChatHistory();

  // Fetch available models on mount
  useEffect(() => {
    fetch("/api/chat/models")
      .then((r) => r.json())
      .then((data: ModelInfo[]) => {
        setModels(data);
        if (data.length > 0 && !selectedModel) {
          setSelectedModel(data[0].id);
        }
      })
      .catch(() => toast.error("Failed to load models"));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Use a ref so the transport always reads the latest selectedModel at request time
  const selectedModelRef = useRef(selectedModel);
  selectedModelRef.current = selectedModel;

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/chat",
        fetch: (input, init) => {
          if (init?.body && typeof init.body === "string") {
            const body = JSON.parse(init.body);
            body.model = selectedModelRef.current;
            return fetch(input, { ...init, body: JSON.stringify(body) });
          }
          return fetch(input, init);
        },
      }),
    [] // eslint-disable-line react-hooks/exhaustive-deps
  );

  // Use a ref for onFinish to avoid stale closures
  const onFinishRef = useRef<() => void>(() => {});

  const {
    messages,
    setMessages,
    sendMessage,
    status,
    stop,
  } = useChat({
    id: activeChatId,
    transport,
    messages: initialMessages,
    onFinish: () => onFinishRef.current(),
    onError: (err) => {
      toast.error(err.message || "Something went wrong");
    },
  });

  // Keep the ref up to date with the latest save logic
  const saveCurrentChat = useCallback(() => {
    if (messages.length === 0) return;

    const firstUserMsg = messages.find((m) => m.role === "user");
    const title = firstUserMsg?.parts
      ?.filter((p): p is Extract<typeof p, { type: "text" }> => p.type === "text")
      .map((p) => p.text)
      .join("")
      .slice(0, 50) || "New Chat";

    save({
      id: activeChatId,
      title,
      model: selectedModel,
      messages,
      createdAt: load(activeChatId)?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  }, [messages, activeChatId, selectedModel, save, load]);

  onFinishRef.current = saveCurrentChat;

  function handleSelectChat(id: string) {
    const chat = load(id);
    if (!chat) return;

    setActiveChatId(id);
    setInitialMessages(chat.messages);
    setMessages(chat.messages);
    setSelectedModel(chat.model);
  }

  function handleNewChat() {
    const newId = nanoid();
    setActiveChatId(newId);
    setInitialMessages([]);
    setMessages([]);
    setInput("");
  }

  function handleDeleteChat(id: string) {
    remove(id);
    if (id === activeChatId) {
      handleNewChat();
    }
  }

  function handleClearAll() {
    clearAll();
    handleNewChat();
  }

  function handleSubmitMessage() {
    if (!input.trim() || !selectedModel) return;
    sendMessage({ text: input });
    setInput("");
  }

  return (
    <div className="flex h-full">
      {/* Chat area */}
      <div className="flex flex-1 flex-col">
        <ChatMessages messages={messages} status={status} />
        <ChatInput
          input={input}
          onInputChange={setInput}
          onSubmit={handleSubmitMessage}
          onStop={stop}
          isStreaming={status === "streaming"}
          models={models}
          selectedModel={selectedModel}
          onModelChange={setSelectedModel}
        />
      </div>

      {/* History panel */}
      <ChatHistoryPanel
        chats={chats}
        activeChatId={activeChatId}
        onSelectChat={handleSelectChat}
        onNewChat={handleNewChat}
        onDeleteChat={handleDeleteChat}
        onClearAll={handleClearAll}
      />
    </div>
  );
}
