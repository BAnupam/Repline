/**
 * Claude via the official SDK: structured output (output_config.format) and server-side
 * refusal fallbacks (fallbacks: "default"). Low effort: this is a short extraction task.
 */
import Anthropic, { APIConnectionError, APIConnectionTimeoutError, APIError } from '@anthropic-ai/sdk';

import { classifyHttp } from '@/domain/ai/retry-policy';
import { buildUserPrompt, ESTIMATE_JSON_SCHEMA, SYSTEM_INSTRUCTION } from '@/domain/ai/schema';

import { ProviderFailure, TIMEOUT_MS, type ClientArgs } from './http';

export async function anthropicEstimate({ apiKey, model, req, signal }: ClientArgs): Promise<string> {
  const client = new Anthropic({ apiKey, timeout: TIMEOUT_MS, maxRetries: 0 });
  const content: Anthropic.Beta.BetaContentBlockParam[] = [];
  if (req.imageBase64Jpeg) content.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: req.imageBase64Jpeg } });
  content.push({ type: 'text', text: buildUserPrompt(req) });
  try {
    const msg = await client.beta.messages.create(
      {
        model,
        max_tokens: 4096,
        system: SYSTEM_INSTRUCTION,
        messages: [{ role: 'user', content }],
        output_config: { effort: 'low', format: { type: 'json_schema', schema: ESTIMATE_JSON_SCHEMA as unknown as Record<string, unknown> } },
        fallbacks: 'default',
        betas: ['server-side-fallback-2026-07-01'],
      },
      { signal },
    );
    if (msg.stop_reason === 'refusal') throw new ProviderFailure({ kind: 'invalid_response', message: 'The provider declined to estimate this meal. You can fill it in manually.' });
    const text = msg.content.map((b) => (b.type === 'text' ? b.text : '')).join('');
    if (!text) throw new ProviderFailure({ kind: 'invalid_response', message: "The estimate couldn't be read (empty response)." });
    return text;
  } catch (e) {
    if (e instanceof ProviderFailure) throw e;
    if (e instanceof APIConnectionTimeoutError) throw new ProviderFailure({ kind: 'transient', message: 'The estimate took too long. Trying again shortly.' });
    if (e instanceof APIConnectionError) throw new ProviderFailure({ kind: 'offline', message: 'No connection. Repline will estimate when you are back online.' });
    if (e instanceof APIError && e.status) throw new ProviderFailure(classifyHttp(e.status, e.headers?.get?.('retry-after') ?? null));
    throw e;
  }
}
