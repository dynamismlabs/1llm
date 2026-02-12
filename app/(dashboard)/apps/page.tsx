"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ChevronRight, Loader2, Unplug } from "lucide-react";

interface ConnectedApp {
  id: string;
  name: string;
  description: string | null;
  logoUrl: string | null;
  scopes: string[];
  connectedAt: string;
  tokensUsed: number;
  status: "active" | "revoked";
}

function formatTokens(tokens: number): string {
  if (tokens >= 1_000_000) {
    return `${(tokens / 1_000_000).toFixed(1)}M`;
  }
  if (tokens >= 1_000) {
    return `${(tokens / 1_000).toFixed(1)}k`;
  }
  return tokens.toString();
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

/** Extract provider names from OAuth scopes (e.g. "openai:read" -> "OpenAI") */
function extractProviders(scopes: string[]): string[] {
  const providerMap: Record<string, string> = {
    openai: "OpenAI",
    anthropic: "Anthropic",
    google: "Google",
    groq: "Groq",
    mistral: "Mistral",
    perplexity: "Perplexity",
    together: "Together",
    cohere: "Cohere",
  };

  const providers = new Set<string>();
  for (const scope of scopes) {
    const prefix = scope.split(":")[0].toLowerCase();
    if (providerMap[prefix]) {
      providers.add(providerMap[prefix]);
    }
  }

  // If no provider-specific scopes found, show scopes as-is
  if (providers.size === 0 && scopes.length > 0) {
    return scopes.map((s) => s.replace(/_/g, " "));
  }

  return Array.from(providers);
}

export default function AppsPage() {
  const router = useRouter();
  const [apps, setApps] = useState<ConnectedApp[]>([]);
  const [loading, setLoading] = useState(true);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  async function fetchApps() {
    try {
      const res = await fetch("/api/apps");
      if (res.ok) {
        const data = await res.json();
        setApps(data);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchApps();
  }, []);

  async function handleRevoke(appId: string) {
    setRevokingId(appId);
    try {
      const res = await fetch(`/api/apps/${appId}`, { method: "DELETE" });
      if (res.ok) {
        setApps((prev) => prev.filter((a) => a.id !== appId));
      }
    } finally {
      setRevokingId(null);
    }
  }

  if (loading) {
    return (
      <div className="flex flex-col gap-6 p-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold tracking-tight">Connected Apps</h1>
        </div>
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      </div>
    );
  }

  if (apps.length === 0) {
    return (
      <div className="flex flex-col gap-6 p-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold tracking-tight">Connected Apps</h1>
        </div>
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <Unplug className="h-12 w-12 text-muted-foreground/50 mb-4" />
          <h2 className="text-lg font-semibold">No connected apps</h2>
          <p className="text-muted-foreground text-sm mt-1 max-w-md">
            When third-party applications connect to your account via OAuth,
            they will appear here. You can manage their permissions and revoke
            access at any time.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Connected Apps</h1>
      </div>

      <div className="rounded-md border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>App Name</TableHead>
              <TableHead>Access</TableHead>
              <TableHead>Connected</TableHead>
              <TableHead>Usage (Cycle)</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-[100px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {apps.map((app) => {
              const providers = extractProviders(app.scopes);
              return (
                <TableRow
                  key={app.id}
                  className="cursor-pointer hover:bg-muted/50"
                  onClick={() => router.push(`/apps/${app.id}`)}
                >
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <Avatar className="h-9 w-9 rounded-md border">
                        <AvatarImage
                          src={app.logoUrl ?? undefined}
                          alt={app.name}
                        />
                        <AvatarFallback>
                          {app.name.substring(0, 2)}
                        </AvatarFallback>
                      </Avatar>
                      <span className="font-medium">{app.name}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-1 flex-wrap">
                      {providers.length > 0 ? (
                        providers.map((p) => (
                          <Badge
                            key={p}
                            variant="secondary"
                            className="text-xs font-normal"
                          >
                            {p}
                          </Badge>
                        ))
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          --
                        </span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatDate(app.connectedAt)}
                  </TableCell>
                  <TableCell>{formatTokens(app.tokensUsed)}</TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        app.status === "active" ? "default" : "secondary"
                      }
                    >
                      {app.status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div
                      className="flex items-center justify-end gap-2"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-destructive hover:text-destructive text-xs"
                        disabled={revokingId === app.id}
                        onClick={() => handleRevoke(app.id)}
                      >
                        {revokingId === app.id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          "Revoke"
                        )}
                      </Button>
                      <Button variant="ghost" size="icon" render={<Link href={`/apps/${app.id}`} />}>
                        <ChevronRight className="h-4 w-4 text-muted-foreground" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
