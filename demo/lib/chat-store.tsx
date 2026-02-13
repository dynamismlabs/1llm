"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { ChatMessage } from "./types";

export type ChatEntry = {
  id: string;
  title: string;
  model: string;
  messages: ChatMessage[];
  createdAt: Date;
};

type ChatStoreContextValue = {
  chats: ChatEntry[];
  addOrUpdateChat: (chat: ChatEntry) => void;
  deleteChat: (id: string) => void;
  clearAll: () => void;
  getChat: (id: string) => ChatEntry | undefined;
};

const ChatStoreContext = createContext<ChatStoreContextValue | null>(null);

export function ChatStoreProvider({ children }: { children: ReactNode }) {
  const [chats, setChats] = useState<ChatEntry[]>([]);

  const addOrUpdateChat = useCallback((chat: ChatEntry) => {
    setChats((prev) => {
      const index = prev.findIndex((c) => c.id === chat.id);
      if (index >= 0) {
        const updated = [...prev];
        updated[index] = chat;
        return updated;
      }
      return [chat, ...prev];
    });
  }, []);

  const deleteChat = useCallback((id: string) => {
    setChats((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const clearAll = useCallback(() => {
    setChats([]);
  }, []);

  const getChat = useCallback(
    (id: string) => {
      return chats.find((c) => c.id === id);
    },
    [chats]
  );

  const value = useMemo(
    (): ChatStoreContextValue => ({
      chats,
      addOrUpdateChat,
      deleteChat,
      clearAll,
      getChat,
    }),
    [chats, addOrUpdateChat, deleteChat, clearAll, getChat]
  );

  return (
    <ChatStoreContext.Provider value={value}>
      {children}
    </ChatStoreContext.Provider>
  );
}

export function useChatStore(): ChatStoreContextValue {
  const ctx = useContext(ChatStoreContext);
  if (!ctx) {
    throw new Error("useChatStore must be used within a ChatStoreProvider");
  }
  return ctx;
}
