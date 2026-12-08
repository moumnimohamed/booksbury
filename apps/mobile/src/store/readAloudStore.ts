import { create } from 'zustand';

import type { VoiceDownloadProgress } from '@/services/speech/ttsEngine';

export type ReadAloudState = {
  /** Text book being read, or `null`. */
  bookId: string | null;
  chapterIndex: number;
  /** Sentence being spoken (or where reading will start), in the open chapter. */
  sentenceIndex: number;
  sentenceCount: number;
  isPlaying: boolean;
  /** Waiting for the voice to make the next sentence. */
  isPreparing: boolean;
  /** Set while the voice of the book's language downloads. */
  voiceDownload: VoiceDownloadProgress | null;
  readError: string | null;
  rate: number;
  /**
   * Goes up on every jump (tapped sentence, chapter change) so the reader
   * scrolls to the new sentence even after being scrolled away by hand.
   */
  jumpCount: number;
};

export const initialReadAloudState: ReadAloudState = {
  bookId: null,
  chapterIndex: 0,
  sentenceIndex: 0,
  sentenceCount: 0,
  isPlaying: false,
  isPreparing: false,
  voiceDownload: null,
  readError: null,
  rate: 1,
  jumpCount: 0,
};

/**
 * Mirror of the read-aloud engine for the UI. Only `readAloudService` writes
 * to it. Screens read from it and send commands through the service.
 */
export const useReadAloudStore = create<ReadAloudState>()(() => initialReadAloudState);
