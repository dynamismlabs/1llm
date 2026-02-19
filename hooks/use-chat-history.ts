"use client";

import { useState, useCallback } from "react";
import type { ChatSession } from "@/lib/chat/storage";
import {
  getAllChats,
  getChat,
  saveChat as saveChatStorage,
  deleteChat as deleteChatStorage,
  clearAllChats as clearAllStorage,
} from "@/lib/chat/storage";

export function useChatHistory() {
  const [chats, setChats] = useState<ChatSession[]>(() => getAllChats());

  const refresh = useCallback(() => {
    setChats(getAllChats());
  }, []);

  const save = useCallback(
    (chat: ChatSession) => {
      saveChatStorage(chat);
      refresh();
    },
    [refresh]
  );

  const remove = useCallback(
    (id: string) => {
      deleteChatStorage(id);
      refresh();
    },
    [refresh]
  );

  const clearAll = useCallback(() => {
    clearAllStorage();
    refresh();
  }, [refresh]);

  const load = useCallback((id: string) => {
    return getChat(id);
  }, []);

  return { chats, save, remove, clearAll, load, refresh };
}
