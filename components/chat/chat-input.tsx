"use client";

import { useRef, type KeyboardEvent } from "react";
import { SendHorizontal, Square } from "lucide-react";
import type { ModelInfo } from "@/lib/proxy/models";
import { ModelSelector } from "./model-selector";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupTextarea,
} from "@/components/ui/input-group";
import { Button } from "@/components/ui/button";

interface ChatInputProps {
  input: string;
  onInputChange: (value: string) => void;
  onSubmit: () => void;
  onStop: () => void;
  isStreaming: boolean;
  models: ModelInfo[];
  selectedModel: string;
  onModelChange: (model: string) => void;
}

export function ChatInput({
  input,
  onInputChange,
  onSubmit,
  onStop,
  isStreaming,
  models,
  selectedModel,
  onModelChange,
}: ChatInputProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (input.trim() && !isStreaming) {
        onSubmit();
      }
    }
  }

  return (
    <div className="border-t bg-background p-4">
      <div className="flex items-end gap-3">
        <ModelSelector
          models={models}
          value={selectedModel}
          onValueChange={onModelChange}
          disabled={isStreaming}
        />
      </div>
      <div className="mt-3">
        <InputGroup className="h-auto items-end">
          <InputGroupTextarea
            ref={textareaRef}
            placeholder="Send a message..."
            value={input}
            onChange={(e) => onInputChange(e.target.value)}
            onKeyDown={handleKeyDown}
            rows={1}
            className="min-h-10 max-h-40 py-2.5"
          />
          <InputGroupAddon align="inline-end">
            {isStreaming ? (
              <Button
                size="icon-xs"
                variant="ghost"
                onClick={onStop}
                type="button"
              >
                <Square className="size-3.5" />
              </Button>
            ) : (
              <Button
                size="icon-xs"
                variant="ghost"
                onClick={onSubmit}
                type="button"
                disabled={!input.trim() || !selectedModel}
              >
                <SendHorizontal className="size-3.5" />
              </Button>
            )}
          </InputGroupAddon>
        </InputGroup>
      </div>
    </div>
  );
}
