import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { storageKey } from '@/services/storage/keyValueStore';
import type { PlaybackRate, SkipInterval } from '@/types/audiobook';

type SettingsState = {
  /** YouTube Data API key supplied by the user. Stays on the device. */
  youtubeApiKey: string | null;
  playbackRate: PlaybackRate;
  skipBackSec: SkipInterval;
  skipForwardSec: SkipInterval;
  hydrated: boolean;
};

type SettingsActions = {
  setYoutubeApiKey: (key: string | null) => void;
  setPlaybackRate: (rate: PlaybackRate) => void;
  setSkipBackSec: (seconds: SkipInterval) => void;
  setSkipForwardSec: (seconds: SkipInterval) => void;
  reset: () => void;
};

const defaults = {
  youtubeApiKey: null,
  playbackRate: 1,
  skipBackSec: 15,
  skipForwardSec: 30,
} satisfies Omit<SettingsState, 'hydrated'>;

/** User preferences, persisted with AsyncStorage. */
export const useSettingsStore = create<SettingsState & SettingsActions>()(
  persist(
    (set) => ({
      ...defaults,
      hydrated: false,
      setYoutubeApiKey: (key) => {
        const trimmed = key?.trim() ?? '';
        set({ youtubeApiKey: trimmed.length > 0 ? trimmed : null });
      },
      setPlaybackRate: (playbackRate) => set({ playbackRate }),
      setSkipBackSec: (skipBackSec) => set({ skipBackSec }),
      setSkipForwardSec: (skipForwardSec) => set({ skipForwardSec }),
      reset: () => set({ ...defaults }),
    }),
    {
      name: storageKey('settings'),
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ youtubeApiKey, playbackRate, skipBackSec, skipForwardSec }) => ({
        youtubeApiKey,
        playbackRate,
        skipBackSec,
        skipForwardSec,
      }),
      onRehydrateStorage: () => () => {
        useSettingsStore.setState({ hydrated: true });
      },
    },
  ),
);
