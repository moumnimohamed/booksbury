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
  playbackError: string | null;
  /**
   * Goes up on every jump in the audio (seek, skip, chapter, opening at a
   * position), so the reader can scroll to the new line even when the reader
   * was scrolled away by hand.
   */
  seekCount: number;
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
  playbackError: null,
  seekCount: 0,
};

/**
 * Mirror of the playback engine for the UI. Only the player service writes to
 * it. Screens read from it and send commands through the service.
 */
export const usePlayerStore = create<PlayerState>()(() => initialPlayerState);
