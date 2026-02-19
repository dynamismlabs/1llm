import { ChatContainer } from "@/components/chat/chat-container";

export default function ChatPage() {
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center border-b px-6 h-16">
        <h1 className="text-2xl font-bold tracking-tight">Chat</h1>
      </div>
      <div className="flex-1 overflow-hidden">
        <ChatContainer />
      </div>
    </div>
  );
}
