import { create } from 'zustand';

import { playbackRepository, type ProgressMap } from '@/services/storage/playbackRepository';
import type { PlaybackProgress } from '@/types/audiobook';

type ProgressState = {
  progress: ProgressMap;
  isHydrated: boolean;
};

type ProgressActions = {
  hydrate: () => Promise<void>;
  setProgress: (entry: PlaybackProgress) => Promise<void>;
  removeProgress: (bookId: string) => Promise<void>;
  clear: () => void;
};

/** Listening progress of every book. Written by the player service. */
export const useProgressStore = create<ProgressState & ProgressActions>()((set, get) => ({
  progress: {},
  isHydrated: false,

  hydrate: async () => {
    try {
      set({ progress: await playbackRepository.loadProgress(), isHydrated: true });
    } catch {
      set({ isHydrated: true });
    }
  },

  setProgress: async (entry) => {
    const progress = { ...get().progress, [entry.bookId]: entry };
    set({ progress });
    await playbackRepository.saveProgress(progress);
  },

  removeProgress: async (bookId) => {
    if (!(bookId in get().progress)) return;
    const progress = { ...get().progress };
    delete progress[bookId];
    set({ progress });
    await playbackRepository.saveProgress(progress);
  },

  clear: () => set({ progress: {} }),
}));
