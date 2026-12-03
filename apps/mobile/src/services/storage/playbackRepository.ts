import type { PlaybackProgress, PlaybackSession } from '@/types/audiobook';

import { readJson, removeKeys, storageKey, writeJson } from './keyValueStore';

const PROGRESS_KEY = storageKey('playback', 'progress');
const SESSION_KEY = storageKey('playback', 'session');

export type ProgressMap = Record<string, PlaybackProgress>;

/** Listening progress of every book, plus the last player session. */
export const playbackRepository = {
  async loadProgress(): Promise<ProgressMap> {
    return (await readJson<ProgressMap>(PROGRESS_KEY)) ?? {};
  },

  saveProgress(progress: ProgressMap): Promise<void> {
    return writeJson(PROGRESS_KEY, progress);
  },

  loadSession(): Promise<PlaybackSession | null> {
    return readJson<PlaybackSession>(SESSION_KEY);
  },

  saveSession(session: PlaybackSession): Promise<void> {
    return writeJson(SESSION_KEY, session);
  },

  clearSession(): Promise<void> {
    return removeKeys(SESSION_KEY);
  },
};
