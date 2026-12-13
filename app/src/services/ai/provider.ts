/**
 * One adapter for every AI provider (spec §3.6). Each client returns raw JSON text;
 * validation is shared (domain/ai/validate.ts). Keys and request/response bodies are never logged.
 */
import type { ProviderError } from '@/domain/ai/retry-policy';
import type { EstimateRequest, MealEstimate } from '@/domain/ai/schema';
import { validateEstimate, type ValidatedItem } from '@/domain/ai/validate';

import { anthropicEstimate } from './anthropic';
import { geminiEstimate } from './gemini';
import { ProviderFailure, TIMEOUT_MS, type ClientArgs } from './http';
import { openaiEstimate } from './openai';

export type ProviderId = 'gemini' | 'openai' | 'anthropic';

export const PROVIDERS: Record<ProviderId, { label: string; defaultModel: string; keyUrl: string; notice?: string }> = {
  gemini: {
    label: 'Google Gemini',
    defaultModel: 'gemini-3.5-flash-lite',
    keyUrl: 'https://aistudio.google.com/apikey',
    notice: "On Gemini's free tier, Google may use what you send (meal text and photos) to improve its products. Turn on billing in Google AI Studio to opt out.",
  },
  openai: { label: 'OpenAI', defaultModel: 'gpt-6-luna', keyUrl: 'https://platform.openai.com/api-keys' },
  anthropic: { label: 'Anthropic Claude', defaultModel: 'claude-opus-5-5', keyUrl: 'https://platform.claude.com/settings/keys' },
};

export type EstimateOutcome = { ok: true; estimate: MealEstimate & { items: ValidatedItem[] } } | { ok: false; error: ProviderError };

const CLIENTS: Record<ProviderId, (a: ClientArgs) => Promise<string>> = {
  gemini: geminiEstimate,
  openai: openaiEstimate,
  anthropic: anthropicEstimate,
};

export async function estimateMeal(provider: ProviderId, apiKey: string | null, model: string | null, req: EstimateRequest): Promise<EstimateOutcome> {
  if (!apiKey) return { ok: false, error: { kind: 'auth', message: 'Add an API key in Settings → AI estimates.' } };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const text = await CLIENTS[provider]({ apiKey, model: model || PROVIDERS[provider].defaultModel, req, signal: controller.signal });
    const v = validateEstimate(text);
    return v.ok ? v : { ok: false, error: { kind: 'invalid_response', message: v.error } };
  } catch (e) {
    if (e instanceof ProviderFailure) return { ok: false, error: e.error };
    return { ok: false, error: { kind: 'transient', message: 'Something went wrong getting the estimate. Trying again shortly.' } };
  } finally {
    clearTimeout(timer);
  }
}
