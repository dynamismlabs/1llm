import { createOpenRouter } from '@openrouter/ai-sdk-provider';
import { type LanguageModel, extractReasoningMiddleware, wrapLanguageModel } from 'ai';
import type { LanguageModelV3 } from '@ai-sdk/provider';

const THINKING_SUFFIX_REGEX = /-thinking$/;

export function getLanguageModel(modelId: string, apiKey: string): LanguageModel {
  const openrouter = createOpenRouter({
    baseURL: process.env.ONELLM_BASE_URL || 'http://localhost:3000/api/v1',
    apiKey,
  });

  const isReasoningModel = modelId.includes('reasoning') || modelId.endsWith('-thinking');

  if (isReasoningModel) {
    const cleanModelId = modelId.replace(THINKING_SUFFIX_REGEX, '');

    // biome-ignore lint: openrouter type mismatch with ai sdk
    return wrapLanguageModel({
      model: openrouter.languageModel(cleanModelId) as unknown as LanguageModelV3,
      middleware: extractReasoningMiddleware({ tagName: 'thinking' }),
    });
  }

  return openrouter.languageModel(modelId) as unknown as LanguageModel;
}

export function getTitleModel(apiKey: string): LanguageModel {
  const openrouter = createOpenRouter({
    baseURL: process.env.ONELLM_BASE_URL || 'http://localhost:3000/api/v1',
    apiKey,
  });

  return openrouter.languageModel('openai/gpt-5-nano') as unknown as LanguageModel;
}
