import { streamText, convertToModelMessages, type UIMessage } from "ai";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { parseModelId, createProviderForRequest } from "@/lib/proxy/models";
import { getKeys, decryptKey } from "@/lib/vault/service";

export async function POST(request: Request) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { messages, model: modelId } = (await request.json()) as {
    messages: UIMessage[];
    model: string;
  };

  if (!modelId) {
    return new Response("Missing model", { status: 400 });
  }

  // Parse the composite model ID (e.g. "openai/gpt-4o")
  const { provider, model } = parseModelId(modelId);

  // Find the user's key for this provider
  const keys = await getKeys(session.user.id);
  const providerKey = keys.find((k) => k.provider === provider);

  if (!providerKey) {
    return new Response(
      `No API key found for provider "${provider}". Add one in Keys Management.`,
      { status: 404 }
    );
  }

  // Decrypt the key
  let decryptedKey: string;
  try {
    decryptedKey = await decryptKey(providerKey.id, session.user.id);
  } catch {
    return new Response(
      JSON.stringify({ error: "Failed to decrypt provider key. Please re-add your key." }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }

  // Create the provider instance
  const aiProvider = createProviderForRequest(provider, decryptedKey);

  // Convert UI messages to model messages for the AI SDK
  const modelMessages = await convertToModelMessages(messages);

  // Stream the response (no usage recording — this is a demo/test feature)
  const result = streamText({
    model: aiProvider(model),
    messages: modelMessages,
  });

  return result.toUIMessageStreamResponse();
}
