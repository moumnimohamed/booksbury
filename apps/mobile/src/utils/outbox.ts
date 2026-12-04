/**
 * The queue of learning writes waiting for Appwrite: swipes, progress,
 * settings. Each change is saved on the phone first and sent when the network
 * allows, so no swipe is lost offline. Pure, so it is tested on its own
 * (tests/outbox.test.mjs).
 */

export type OutboxKind = 'event' | 'progress' | 'deleteProgress' | 'settings';

export type OutboxItem = {
  id: string;
  kind: OutboxKind;
  /** The row it writes: the event id, the card id, or the user's settings. */
  rowId: string;
  payload: unknown;
  attempts: number;
  /** Epoch milliseconds before which it is not tried again. */
  nextAttemptAt: number;
};

/** First wait after a failure, doubled after each failure up to the cap. */
const FIRST_RETRY_MS = 2_000;
const MAX_RETRY_MS = 5 * 60_000;
/** After this many failures that the server refused for good, the item is dropped. */
export const MAX_REFUSED_ATTEMPTS = 5;

/**
 * The queue with a new item at the end. Every swipe event is kept, while a
 * newer progress, delete or settings write replaces an older pending one of
 * the same row: only the latest state of a row matters.
 */
export const enqueue = (items: readonly OutboxItem[], item: OutboxItem): OutboxItem[] => {
  if (item.kind === 'event') return [...items, item];
  const sameRow = (other: OutboxItem): boolean =>
    other.rowId === item.rowId && other.kind !== 'event' && (other.kind === 'settings') === (item.kind === 'settings');
  return [...items.filter((other) => !sameRow(other)), item];
};

/** The items that may be sent now, in the order they were queued. */
export const readyItems = (items: readonly OutboxItem[], now: number): OutboxItem[] => items.filter((item) => item.nextAttemptAt <= now);

/** When to try again after `attempts` failures. */
export const nextRetryAt = (attempts: number, now: number): number => now + Math.min(FIRST_RETRY_MS * 2 ** Math.max(0, attempts - 1), MAX_RETRY_MS);

export const markDone = (items: readonly OutboxItem[], id: string): OutboxItem[] => items.filter((item) => item.id !== id);

export const markFailed = (items: readonly OutboxItem[], id: string, now: number): OutboxItem[] =>
  items.map((item) => (item.id === id ? { ...item, attempts: item.attempts + 1, nextAttemptAt: nextRetryAt(item.attempts + 1, now) } : item));

/** The earliest moment an item can be tried again, or `null` when the queue is empty. */
export const nextWakeAt = (items: readonly OutboxItem[]): number | null =>
  items.length === 0 ? null : Math.min(...items.map((item) => item.nextAttemptAt));

/**
 * How a write ended. `done`: saved, or already there (a retried event answers
 * 409, a deleted row 404). `retry`: offline or a passing server error.
 * `refused`: the server will never take it (bad data, no permission).
 */
export type WriteOutcome = 'done' | 'retry' | 'refused';

export const outcomeOf = (kind: OutboxKind, httpCode: number | null): WriteOutcome => {
  if (httpCode === null) return 'retry';
  if (httpCode >= 200 && httpCode < 300) return 'done';
  if (kind === 'event' && httpCode === 409) return 'done';
  if (kind === 'deleteProgress' && httpCode === 404) return 'done';
  // 401: the session ended, the write waits for the next sign-in. 408, 429, 5xx: passing.
  if (httpCode === 401 || httpCode === 408 || httpCode === 429 || httpCode >= 500) return 'retry';
  return 'refused';
};
