"use client";

import Link from "next/link";
import type { ModelInfo } from "@/lib/proxy/models";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface ModelSelectorProps {
  models: ModelInfo[];
  value: string;
  onValueChange: (value: string) => void;
  disabled?: boolean;
}

export function ModelSelector({
  models,
  value,
  onValueChange,
  disabled,
}: ModelSelectorProps) {
  if (models.length === 0) {
    return (
      <div className="text-xs text-muted-foreground">
        No models available.{" "}
        <Link href="/keys" className="underline underline-offset-2 hover:text-foreground">
          Add provider keys
        </Link>
      </div>
    );
  }

  // Group models by provider
  const grouped = models.reduce<Record<string, ModelInfo[]>>((acc, m) => {
    (acc[m.provider] ??= []).push(m);
    return acc;
  }, {});

  return (
    <Select value={value} onValueChange={(v) => { if (v !== null) onValueChange(v); }} disabled={disabled}>
      <SelectTrigger size="sm">
        <SelectValue placeholder="Select a model" />
      </SelectTrigger>
      <SelectContent>
        {Object.entries(grouped).map(([provider, providerModels]) => (
          <SelectGroup key={provider}>
            <SelectLabel className="capitalize">{provider}</SelectLabel>
            {providerModels.map((m) => (
              <SelectItem key={m.id} value={m.id}>
                {m.name}
              </SelectItem>
            ))}
          </SelectGroup>
        ))}
      </SelectContent>
    </Select>
  );
}
