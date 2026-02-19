"use client";

import { Plus, Trash2, Download, MessageSquare } from "lucide-react";
import type { ChatSession } from "@/lib/chat/storage";
import { exportChatsAsJSON, exportChatsAsMarkdown } from "@/lib/chat/storage";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

interface ChatHistoryPanelProps {
  chats: ChatSession[];
  activeChatId: string | null;
  onSelectChat: (id: string) => void;
  onNewChat: () => void;
  onDeleteChat: (id: string) => void;
  onClearAll: () => void;
}

function downloadFile(content: string, filename: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function formatRelativeTime(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  const diffHr = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHr / 24);

  if (diffMin < 1) return "just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHr < 24) return `${diffHr}h ago`;
  if (diffDay < 7) return `${diffDay}d ago`;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function ChatHistoryPanel({
  chats,
  activeChatId,
  onSelectChat,
  onNewChat,
  onDeleteChat,
  onClearAll,
}: ChatHistoryPanelProps) {
  return (
    <div className="flex h-full w-80 flex-col border-l bg-background">
      {/* Header */}
      <div className="flex items-center justify-between border-b px-4 py-3">
        <h3 className="text-sm font-medium">Chat History</h3>
        <Button size="icon-xs" variant="ghost" onClick={onNewChat}>
          <Plus className="size-3.5" />
        </Button>
      </div>

      {/* Warning */}
      <div className="px-4 pt-3">
        <p className="text-xs text-muted-foreground">
          For demo purposes. Chats are persisted locally.
        </p>
      </div>

      {/* Chat list */}
      <ScrollArea className="flex-1 px-2 py-2">
        {chats.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <MessageSquare className="size-6 text-muted-foreground/50 mb-2" />
            <p className="text-xs text-muted-foreground">No chats yet</p>
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            {chats.map((chat) => (
              <button
                key={chat.id}
                onClick={() => onSelectChat(chat.id)}
                className={cn(
                  "flex w-full flex-col gap-1 rounded-lg px-3 py-2 text-left text-sm transition-colors hover:bg-muted",
                  activeChatId === chat.id && "bg-muted"
                )}
              >
                <span className="truncate font-medium text-xs">
                  {chat.title}
                </span>
                <div className="flex items-center gap-2">
                  <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                    {chat.model.split("/").pop()}
                  </Badge>
                  <span className="text-[10px] text-muted-foreground">
                    {formatRelativeTime(chat.updatedAt)}
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </ScrollArea>

      {/* Footer */}
      <div className="flex items-center gap-2 border-t px-4 py-3">
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button size="xs" variant="outline" disabled={chats.length === 0}>
                <Download className="size-3" />
                Export
              </Button>
            }
          />
          <DropdownMenuContent align="start">
            <DropdownMenuItem
              onClick={() =>
                downloadFile(
                  exportChatsAsJSON(),
                  "1llm-chats.json",
                  "application/json"
                )
              }
            >
              Export as JSON
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() =>
                downloadFile(
                  exportChatsAsMarkdown(),
                  "1llm-chats.md",
                  "text/markdown"
                )
              }
            >
              Export as Markdown
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <AlertDialog>
          <AlertDialogTrigger
            render={
              <Button
                size="xs"
                variant="destructive"
                disabled={chats.length === 0}
              >
                <Trash2 className="size-3" />
                Clear All
              </Button>
            }
          />
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Clear all chats?</AlertDialogTitle>
              <AlertDialogDescription>
                This will permanently delete all chat history from your browser.
                This action cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                onClick={onClearAll}
              >
                Clear All
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  );
}
