import { create } from 'zustand';

import type { PlaybackRate } from '@/types/audiobook';

export type PlayerState = {
  /** Book loaded in the player, or `null` when nothing is loaded. */
  bookId: string | null;
  chapterIndex: number;
  positionSec: number;
  durationSec: number;
  rate: PlaybackRate;
  isPlaying: boolean;
  isBuffering: boolean;
  /** `true` once the native player has opened the audio. */
  isLoaded: boolean;
  error: string | null;
};

export const initialPlayerState: PlayerState = {
  bookId: null,
  chapterIndex: 0,
  positionSec: 0,
  durationSec: 0,
  rate: 1,
  isPlaying: false,
  isBuffering: false,
  isLoaded: false,
  error: null,
};

/**
 * Mirror of the playback engine for the UI. Only the player service writes to
 * it. Screens read from it and send commands through the service.
 */
export const usePlayerStore = create<PlayerState>()(() => initialPlayerState);
