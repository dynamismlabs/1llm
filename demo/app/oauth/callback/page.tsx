"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef } from "react";
import { useAuth } from "@/lib/auth-context";

function OAuthCallbackInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setOAuthTokens } = useAuth();
  const hasExchanged = useRef(false);

  useEffect(() => {
    if (hasExchanged.current) return;

    const code = searchParams.get("code");
    const state = searchParams.get("state");
    const savedState = sessionStorage.getItem("oauth_state");

    if (!code || !state || state !== savedState) {
      router.replace("/");
      return;
    }

    hasExchanged.current = true;
    const codeVerifier = sessionStorage.getItem("oauth_code_verifier");
    sessionStorage.removeItem("oauth_state");
    sessionStorage.removeItem("oauth_code_verifier");

    const exchangeCode = async () => {
      try {
        const response = await fetch("/api/oauth/token", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            code,
            redirect_uri: `${window.location.origin}/oauth/callback`,
            code_verifier: codeVerifier,
          }),
        });

        if (!response.ok) {
          throw new Error("Token exchange failed");
        }

        const data = await response.json();
        setOAuthTokens(data.access_token, data.refresh_token);
        router.replace("/");
      } catch (error) {
        console.error("OAuth token exchange failed:", error);
        router.replace("/");
      }
    };

    exchangeCode();
  }, [searchParams, router, setOAuthTokens]);

  return (
    <div className="flex h-dvh items-center justify-center">
      <p className="text-muted-foreground">Completing sign in...</p>
    </div>
  );
}

export default function OAuthCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-dvh items-center justify-center">
          <p className="text-muted-foreground">Loading...</p>
        </div>
      }
    >
      <OAuthCallbackInner />
    </Suspense>
  );
}
