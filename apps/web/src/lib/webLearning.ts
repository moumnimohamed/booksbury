import type { RemoteUserSettings } from '@booksbury/shared';
import { applySwipe, mergeRemoteProgress, type CardProgress, type ProgressChange, type SwipeResult } from '../../../mobile/src/utils/learning';
import { enqueue, markDone, markFailed, MAX_REFUSED_ATTEMPTS, nextWakeAt, outcomeOf, readyItems, type OutboxItem } from '../../../mobile/src/utils/outbox';
import { dayKey } from '../../../mobile/src/utils/rewards';
import { deleteRemoteProgress, writeRemoteEvent, writeRemoteProgress, writeRemoteReminder } from './appwrite';

type Cache = { progress: Record<string, CardProgress>; outbox: OutboxItem[] };
const key = (uid: string) => `booksbury.web.learning.${uid}`;
const empty = (): Cache => ({ progress: {}, outbox: [] });
export const loadLearning = (uid: string): Cache => {
  try { return JSON.parse(localStorage.getItem(key(uid)) ?? '') as Cache; } catch { return empty(); }
};
const save = (uid: string, cache: Cache) => localStorage.setItem(key(uid), JSON.stringify(cache));
const id = (prefix: string) => `${prefix}_${crypto.randomUUID().replaceAll('-', '')}`;

export function mergeProgress(uid: string, remote: readonly CardProgress[]): Record<string, CardProgress> {
  const cache = loadLearning(uid);
  const pending = new Set(cache.outbox.filter((item) => item.kind === 'progress').map((item) => item.rowId));
  const merged = mergeRemoteProgress(cache.progress, remote, pending);
  cache.progress = merged.progress;
  for (const cardId of merged.toSend) {
    cache.outbox = enqueue(cache.outbox, { id: id('q'), kind: 'progress', rowId: cardId,
      payload: cache.progress[cardId], attempts: 0, nextAttemptAt: Date.now() });
  }
  save(uid, cache);
  return cache.progress;
}

export function recordSwipe(uid: string, cardId: string, result: SwipeResult, sessionId: string): ProgressChange | null {
  const cache = loadLearning(uid);
  const now = Date.now();
  const day = dayKey(now);
  const change = applySwipe(cache.progress[cardId], cardId, result, { now, sessionId, day });
  if (!change) return null;
  cache.progress[cardId] = change.progress;
  cache.outbox = enqueue(cache.outbox, { id: id('q'), kind: 'progress', rowId: cardId,
    payload: change.progress, attempts: 0, nextAttemptAt: now });
  cache.outbox = enqueue(cache.outbox, { id: id('q'), kind: 'event', rowId: id('ev'),
    payload: change.event, attempts: 0, nextAttemptAt: now });
  save(uid, cache);
  return change;
}

export function queueReminder(uid: string, settings: RemoteUserSettings): void {
  const cache = loadLearning(uid);
  cache.outbox = enqueue(cache.outbox, { id: id('q'), kind: 'settings', rowId: uid,
    payload: settings, attempts: 0, nextAttemptAt: Date.now() });
  save(uid, cache);
}

export function forgetProgress(uid: string, cardId: string): void {
  const cache = loadLearning(uid);
  delete cache.progress[cardId];
  cache.outbox = enqueue(cache.outbox, { id: id('q'), kind: 'deleteProgress', rowId: cardId,
    payload: null, attempts: 0, nextAttemptAt: Date.now() });
  save(uid, cache);
}

let flushing: Promise<void> | null = null;
let wakeTimer: ReturnType<typeof setTimeout> | null = null;
export function flushLearning(uid: string): Promise<void> {
  if (flushing) return flushing;
  flushing = (async () => {
    for (;;) {
      const cache = loadLearning(uid);
      const item = readyItems(cache.outbox, Date.now())[0];
      if (!item) break;
      let code: number | null = 200;
      try {
        if (item.kind === 'progress') await writeRemoteProgress(uid, item.payload as CardProgress);
        else if (item.kind === 'event') await writeRemoteEvent(uid, item.rowId, item.payload as ProgressChange['event']);
        else if (item.kind === 'settings') await writeRemoteReminder(uid, item.payload as RemoteUserSettings);
        else if (item.kind === 'deleteProgress') await deleteRemoteProgress(item.rowId);
      } catch (error) { code = Number((error as { code?: number })?.code) || null; }
      const outcome = outcomeOf(item.kind, code);
      const latest = loadLearning(uid);
      const finished = outcome === 'done' || (outcome === 'refused' && item.attempts + 1 >= MAX_REFUSED_ATTEMPTS);
      latest.outbox = finished ? markDone(latest.outbox, item.id) : markFailed(latest.outbox, item.id, Date.now());
      save(uid, latest);
      if (!finished) break;
    }
  })().finally(() => {
    flushing = null;
    if (wakeTimer) clearTimeout(wakeTimer);
    const wake = nextWakeAt(loadLearning(uid).outbox);
    if (wake !== null) wakeTimer = setTimeout(() => void flushLearning(uid), Math.max(1000, wake - Date.now()));
  });
  return flushing;
}
