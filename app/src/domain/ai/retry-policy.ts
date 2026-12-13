/**
 * What happens after an estimate attempt (spec §3.5 "Failed estimates and manual retry", AC13).
 * Pure: the queue runner in services/ applies the decision.
 */
import { hoursBetween } from '../dates';

export type ProviderErrorKind =
  | 'auth' //            key rejected → fail now, no auto retry
  | 'invalid_response' // didn't pass validation → fail now, no auto retry
  | 'rate_limit' //      free limit / 429 → wait, doesn't use an attempt
  | 'offline' //         no connection → wait for connectivity, doesn't use an attempt
  | 'transient'; //      timeout, 5xx, overloaded → backoff, uses an attempt

export interface ProviderError {
  kind: ProviderErrorKind;
  message: string; // plain language, shown to the user
  retryAfterS?: number | null;
}

export const MAX_ATTEMPTS = 3;
const BACKOFF_S = [0, 60, 300]; // after attempt 1 → 1 min, after attempt 2 → 5 min
const DEFAULT_RATE_LIMIT_WAIT_S = 3600;
export const MANUAL_RETRY_WINDOW_H = 24;

export type JobDecision =
  | { status: 'queued'; attempts: number; runAfter: Date; lastError: string }
  | { status: 'failed'; attempts: number; lastError: string };

export function decideAfterError(attemptsSoFar: number, error: ProviderError, now: Date): JobDecision {
  const later = (s: number) => new Date(now.getTime() + s * 1000);
  switch (error.kind) {
    case 'auth':
    case 'invalid_response':
      return { status: 'failed', attempts: attemptsSoFar + 1, lastError: error.message };
    case 'rate_limit':
      return { status: 'queued', attempts: attemptsSoFar, runAfter: later(error.retryAfterS ?? DEFAULT_RATE_LIMIT_WAIT_S), lastError: error.message };
    case 'offline':
      // Re-check every 30 s; the runner also waits for the network to come back.
      return { status: 'queued', attempts: attemptsSoFar, runAfter: later(30), lastError: error.message };
    case 'transient': {
      const attempts = attemptsSoFar + 1;
      if (attempts >= MAX_ATTEMPTS) return { status: 'failed', attempts, lastError: error.message };
      return { status: 'queued', attempts, runAfter: later(BACKOFF_S[attempts] ?? 300), lastError: error.message };
    }
  }
}

/** Retry is offered for meals logged in the last 24 hours; older ones get manual fill and delete only. */
export function canRetry(loggedAtIso: string, now: Date): boolean {
  return hoursBetween(loggedAtIso, now) <= MANUAL_RETRY_WINDOW_H;
}

/** A manual Retry resets attempts and queues the job now. */
export const manualRetry = (now: Date) => ({ status: 'queued' as const, attempts: 0, runAfter: now, lastError: null });

/** Map an HTTP status to an error kind (shared by the provider clients). */
export function classifyHttp(status: number, retryAfterHeader?: string | null): ProviderError {
  const retryAfterS = retryAfterHeader && /^\d+$/.test(retryAfterHeader.trim()) ? Number(retryAfterHeader) : null;
  if (status === 401 || status === 403) return { kind: 'auth', message: 'Key rejected. Check your API key in Settings.' };
  if (status === 400 || status === 404) return { kind: 'auth', message: 'The provider rejected the request. Check the model name in Settings.' };
  if (status === 402) return { kind: 'auth', message: 'Your provider account has no credit left.' };
  if (status === 429) return { kind: 'rate_limit', message: 'Free limit reached. Repline will try again later.', retryAfterS };
  return { kind: 'transient', message: `The provider had a problem (${status}). Trying again shortly.` };
}
