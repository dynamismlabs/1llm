import {
  convertToModelMessages,
  createUIMessageStream,
  createUIMessageStreamResponse,
  streamText,
} from 'ai';
import { systemPrompt } from '@/lib/ai/prompts';
import { getLanguageModel } from '@/lib/ai/providers';
import { ChatSDKError } from '@/lib/errors';
import type { ChatMessage } from '@/lib/types';
import { generateUUID } from '@/lib/utils';
import { type PostRequestBody, postRequestBodySchema } from './schema';

export const maxDuration = 60;

export async function POST(request: Request) {
  let requestBody: PostRequestBody;

  try {
    const json = await request.json();
    console.log('Received chat request payload:', JSON.stringify(json, null, 2));
    requestBody = postRequestBodySchema.parse(json);
  } catch (error) {
    console.error('Error parsing request body:', error);
    return new ChatSDKError('bad_request:api').toResponse();
  }

  try {
    const { id, message, messages, selectedChatModel } = requestBody;

    const authToken = request.headers.get('x-auth-token');
    console.log('Auth token present:', !!authToken);

    if (!authToken) {
      return new ChatSDKError('unauthorized:chat').toResponse();
    }

    const uiMessages = messages ? (messages as ChatMessage[]) : [message as ChatMessage];
    console.log('Number of messages:', uiMessages.length);

    const isReasoningModel =
      selectedChatModel.includes('reasoning') || selectedChatModel.includes('thinking');

    const modelMessages = await convertToModelMessages(uiMessages);

    const stream = createUIMessageStream({
      execute: async ({ writer: dataStream }) => {
        console.log('Starting stream execution for model:', selectedChatModel);
        try {
          const result = streamText({
            model: getLanguageModel(selectedChatModel, authToken),
            system: systemPrompt({ selectedChatModel }),
            messages: modelMessages,
            providerOptions: isReasoningModel
              ? {
                  anthropic: {
                    thinking: { type: 'enabled', budgetTokens: 10_000 },
                  },
                }
              : undefined,
          });

          dataStream.merge(result.toUIMessageStream({ sendReasoning: true }));
          console.log('Stream merged successfully');
        } catch (streamError) {
          console.error('Error inside stream execution:', streamError);
          throw streamError;
        }
      },
      generateId: generateUUID,
      onError: (error) => {
        console.error('Stream onError triggered:', error);
        return 'Oops, an error occurred!';
      },
    });

    return createUIMessageStreamResponse({ stream });
  } catch (error) {
    console.error('Error in chat API:', error);

    if (error instanceof ChatSDKError) {
      return error.toResponse();
    }

    console.error('Unhandled error in chat API:', error);
    return new ChatSDKError('offline:chat').toResponse();
  }
}
