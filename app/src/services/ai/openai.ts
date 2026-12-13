/** OpenAI Responses API with strict JSON-schema output. */
import { buildUserPrompt, ESTIMATE_JSON_SCHEMA, SYSTEM_INSTRUCTION } from '@/domain/ai/schema';

import { ProviderFailure, postJson, type ClientArgs } from './http';

export async function openaiEstimate({ apiKey, model, req, signal }: ClientArgs): Promise<string> {
  const content: object[] = [{ type: 'input_text', text: buildUserPrompt(req) }];
  if (req.imageBase64Jpeg) content.push({ type: 'input_image', image_url: `data:image/jpeg;base64,${req.imageBase64Jpeg}` });
  const body = {
    model,
    instructions: SYSTEM_INSTRUCTION,
    input: [{ role: 'user', content }],
    text: { format: { type: 'json_schema', name: 'meal_estimate', schema: ESTIMATE_JSON_SCHEMA, strict: true } },
    store: false,
  };
  const json = (await postJson('https://api.openai.com/v1/responses', { authorization: `Bearer ${apiKey}` }, body, signal)) as {
    output?: { type: string; content?: { type: string; text?: string; refusal?: string }[] }[];
  };
  const parts = (json.output ?? []).flatMap((o) => o.content ?? []);
  if (parts.some((p) => p.type === 'refusal')) throw new ProviderFailure({ kind: 'invalid_response', message: "The provider declined to estimate this meal. You can fill it in manually." });
  const text = parts.filter((p) => p.type === 'output_text').map((p) => p.text ?? '').join('');
  if (!text) throw new ProviderFailure({ kind: 'invalid_response', message: "The estimate couldn't be read (empty response)." });
  return text;
}
