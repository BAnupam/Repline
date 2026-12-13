/** Shared HTTP plumbing for the provider clients. */
import { classifyHttp, type ProviderError } from '@/domain/ai/retry-policy';
import type { EstimateRequest } from '@/domain/ai/schema';

export const TIMEOUT_MS = 30_000;

export interface ClientArgs {
  apiKey: string;
  model: string;
  req: EstimateRequest;
  signal: AbortSignal;
}

export class ProviderFailure extends Error {
  constructor(public readonly error: ProviderError) {
    super(error.message);
  }
}

/** fetch → JSON; maps HTTP and network failures to plain-language errors. */
export async function postJson(url: string, headers: Record<string, string>, body: unknown, signal: AbortSignal): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body), signal });
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw new ProviderFailure({ kind: 'transient', message: 'The estimate took too long. Trying again shortly.' });
    throw new ProviderFailure({ kind: 'offline', message: 'No connection. Repline will estimate when you are back online.' });
  }
  if (!res.ok) throw new ProviderFailure(classifyHttp(res.status, res.headers.get('retry-after')));
  return res.json();
}
