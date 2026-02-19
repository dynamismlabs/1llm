import type { UIMessage } from "ai";

const STORAGE_KEY = "1llm-chat-sessions";

export interface ChatSession {
  id: string;
  title: string;
  model: string;
  messages: UIMessage[];
  createdAt: string;
  updatedAt: string;
}

function readAll(): ChatSession[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeAll(sessions: ChatSession[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions));
  } catch (e) {
    if (
      e instanceof DOMException &&
      e.name === "QuotaExceededError"
    ) {
      throw new Error("localStorage quota exceeded. Clear some chat history.");
    }
    throw e;
  }
}

export function getAllChats(): ChatSession[] {
  return readAll().sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

export function getChat(id: string): ChatSession | undefined {
  return readAll().find((c) => c.id === id);
}

export function saveChat(chat: ChatSession) {
  const sessions = readAll();
  const idx = sessions.findIndex((c) => c.id === chat.id);
  if (idx >= 0) {
    sessions[idx] = chat;
  } else {
    sessions.push(chat);
  }
  writeAll(sessions);
}

export function deleteChat(id: string) {
  writeAll(readAll().filter((c) => c.id !== id));
}

export function clearAllChats() {
  localStorage.removeItem(STORAGE_KEY);
}

export function exportChatsAsJSON(): string {
  return JSON.stringify(getAllChats(), null, 2);
}

export function exportChatsAsMarkdown(): string {
  const chats = getAllChats();
  return chats
    .map((chat) => {
      const header = `# ${chat.title}\n\n**Model:** ${chat.model}  \n**Created:** ${chat.createdAt}\n\n---\n`;
      const msgs = chat.messages
        .map((m) => {
          const role = m.role === "user" ? "User" : "Assistant";
          const text = m.parts
            ?.filter((p): p is Extract<typeof p, { type: "text" }> => p.type === "text")
            .map((p) => p.text)
            .join("") ?? "";
          return `### ${role}\n\n${text}`;
        })
        .join("\n\n");
      return header + msgs;
    })
    .join("\n\n---\n\n");
}
