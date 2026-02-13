import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const { code, redirect_uri, code_verifier } = await request.json();

    const issuerUrl =
      process.env.NEXT_PUBLIC_ONELLM_ISSUER_URL || "http://localhost:3000";
    const clientId = process.env.NEXT_PUBLIC_ONELLM_CLIENT_ID || "";
    const clientSecret = process.env.ONELLM_CLIENT_SECRET || "";

    const response = await fetch(`${issuerUrl}/api/auth/oauth2/token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri,
        client_id: clientId,
        client_secret: clientSecret,
        resource: issuerUrl,
        ...(code_verifier ? { code_verifier } : {}),
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      return NextResponse.json(
        { error: "Token exchange failed", details: error },
        { status: response.status }
      );
    }

    const data = await response.json();
    console.log("[oauth/token] exchange response keys:", Object.keys(data));
    console.log("[oauth/token] access_token is JWT:", data.access_token?.startsWith("eyJ"));
    return NextResponse.json(data);
  } catch (error) {
    console.error("OAuth token exchange error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
