/** Gemini generateContent (REST) with JSON-schema output. */
import { buildUserPrompt, ESTIMATE_JSON_SCHEMA, SYSTEM_INSTRUCTION } from '@/domain/ai/schema';

import { ProviderFailure, postJson, type ClientArgs } from './http';

export async function geminiEstimate({ apiKey, model, req, signal }: ClientArgs): Promise<string> {
  const parts: object[] = [{ text: buildUserPrompt(req) }];
  if (req.imageBase64Jpeg) parts.push({ inline_data: { mime_type: 'image/jpeg', data: req.imageBase64Jpeg } });
  const body = {
    systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
    contents: [{ role: 'user', parts }],
    generationConfig: { responseMimeType: 'application/json', responseJsonSchema: ESTIMATE_JSON_SCHEMA, temperature: 0.2 },
  };
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const json = (await postJson(url, { 'x-goog-api-key': apiKey }, body, signal)) as {
    candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[];
    promptFeedback?: { blockReason?: string };
  };
  const text = json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
  if (!text) throw new ProviderFailure({ kind: 'invalid_response', message: "The estimate couldn't be read (empty response)." });
  return text;
}
