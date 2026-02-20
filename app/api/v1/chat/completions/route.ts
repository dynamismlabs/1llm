import { NextRequest, NextResponse } from 'next/server';
import { resolveAuth, AuthError } from '@/lib/proxy/auth';
import { handleChatCompletion, ProxyError, type StreamingResult } from '@/lib/proxy/service';
import { v7 as uuidv7 } from 'uuid';

// =============================================================================
// POST /api/v1/chat/completions
// =============================================================================
//
// OpenAI-compatible chat completion endpoint. Accepts Bearer token auth
// (OAuth JWT or 1LLM API key) and proxies requests to upstream LLM providers
// using the user's stored provider keys.
//
// Supports both streaming (SSE) and non-streaming (JSON) responses.
// =============================================================================

export async function POST(request: NextRequest) {
  const requestId = `req_${uuidv7()}`;

  try {
    // -------------------------------------------------------------------------
    // 1. Authenticate
    // -------------------------------------------------------------------------
    const authHeader = request.headers.get('authorization');
    const authContext = await resolveAuth(authHeader);

    // -------------------------------------------------------------------------
    // 2. Parse request body
    // -------------------------------------------------------------------------
    let body: Record<string, unknown>;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        {
          error: {
            message: 'Invalid JSON in request body',
            type: 'invalid_request',
            code: 400,
          },
        },
        { status: 400, headers: { 'X-Request-ID': requestId } },
      );
    }

    // -------------------------------------------------------------------------
    // 3. Handle the completion request
    // -------------------------------------------------------------------------
    const result = await handleChatCompletion(body, authContext);

    // -------------------------------------------------------------------------
    // 4. Return response — streaming or non-streaming
    // -------------------------------------------------------------------------
    if ('stream' in result) {
      // StreamingResult — return SSE stream
      const streamingResult = result as StreamingResult;
      return new Response(streamingResult.stream, {
        headers: {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          Connection: 'keep-alive',
          'X-Request-ID': requestId,
        },
      });
    }

    // NonStreamingResult — return JSON
    return NextResponse.json(result.response, {
      headers: { 'X-Request-ID': requestId },
    });
  } catch (error) {
    // -------------------------------------------------------------------------
    // Error handling
    // -------------------------------------------------------------------------
    if (error instanceof AuthError) {
      return NextResponse.json(
        {
          error: {
            message: error.message,
            type: 'auth_error',
            code: error.statusCode,
          },
        },
        { status: error.statusCode, headers: { 'X-Request-ID': requestId } },
      );
    }

    if (error instanceof ProxyError) {
      return NextResponse.json(error.toJSON(), {
        status: error.statusCode,
        headers: { 'X-Request-ID': requestId },
      });
    }

    // Unexpected error — return 500 in OpenRouter error format
    const message = error instanceof Error ? error.message : 'Internal server error';
    return NextResponse.json(
      {
        error: {
          message,
          type: 'internal_error',
          code: 500,
        },
      },
      { status: 500, headers: { 'X-Request-ID': requestId } },
    );
  }
}
