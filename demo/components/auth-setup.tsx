"use client";

import { KeyRoundIcon } from "lucide-react";
import { useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { generateUUID } from "@/lib/utils";
import { Button } from "./ui/button";

function generateCodeVerifier(): string {
  const array = new Uint8Array(48);
  crypto.getRandomValues(array);
  return btoa(String.fromCharCode(...array))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

async function generateCodeChallenge(verifier: string): Promise<string> {
  const encoded = new TextEncoder().encode(verifier);
  const digest = await crypto.subtle.digest("SHA-256", encoded);
  return btoa(String.fromCharCode(...new Uint8Array(digest)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

export function AuthSetup() {
  const { setApiKey } = useAuth();
  const [key, setKey] = useState("");

  const handleSubmitKey = () => {
    const trimmed = key.trim();
    if (trimmed) {
      setApiKey(trimmed);
    }
  };

  const handleOAuth = async () => {
    const clientId = process.env.NEXT_PUBLIC_ONELLM_CLIENT_ID;
    const issuerUrl =
      process.env.NEXT_PUBLIC_ONELLM_ISSUER_URL || "http://localhost:3000";

    const state = generateUUID();
    sessionStorage.setItem("oauth_state", state);

    const codeVerifier = generateCodeVerifier();
    sessionStorage.setItem("oauth_code_verifier", codeVerifier);
    const codeChallenge = await generateCodeChallenge(codeVerifier);

    const redirectUri = `${window.location.origin}/oauth/callback`;

    const params = new URLSearchParams({
      client_id: clientId || "",
      redirect_uri: redirectUri,
      response_type: "code",
      scope: "provider:*",
      state,
      code_challenge: codeChallenge,
      code_challenge_method: "S256",
    });

    window.location.href = `${issuerUrl}/api/auth/oauth2/authorize?${params.toString()}`;
  };

  const hasOAuthConfig = Boolean(process.env.NEXT_PUBLIC_ONELLM_CLIENT_ID);

  return (
    <div className="flex h-dvh items-center justify-center bg-background">
      <div className="mx-auto w-full max-w-md space-y-6 px-4">
        <div className="space-y-2 text-center">
          <h1 className="font-semibold text-2xl tracking-tight">
            Connect to 1LLM
          </h1>
          <p className="text-muted-foreground text-sm">
            {hasOAuthConfig
              ? "Enter your API key or sign in with OAuth to start chatting."
              : "Enter your API key to start chatting."}
          </p>
        </div>

        <div className="space-y-4">
          <div className="space-y-2">
            <label
              className="font-medium text-sm leading-none"
              htmlFor="api-key"
            >
              API Key
            </label>
            <div className="flex gap-2">
              <input
                autoComplete="off"
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                id="api-key"
                onChange={(e) => setKey(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleSubmitKey();
                }}
                placeholder="1llm_..."
                type="password"
                value={key}
              />
              <Button disabled={!key.trim()} onClick={handleSubmitKey}>
                <KeyRoundIcon className="mr-2 size-4" />
                Connect
              </Button>
            </div>
          </div>

          {hasOAuthConfig && (
            <>
              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-background px-2 text-muted-foreground">
                    Or
                  </span>
                </div>
              </div>

              <Button
                className="w-full"
                onClick={handleOAuth}
                variant="outline"
              >
                Sign in with 1LLM
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
