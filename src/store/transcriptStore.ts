import { create } from 'zustand';

import { speechToTextService } from '@/services/transcript/speechToTextService';
import { transcriptService } from '@/services/transcript/transcriptService';
import { youtubeService } from '@/services/youtube/youtubeService';
import { YouTubeError, type Transcript } from '@/types/youtube';

import { useLibraryStore } from './libraryStore';
import { usePlayerStore } from './playerStore';
import { useProgressStore } from './progressStore';
import { useSettingsStore } from './settingsStore';

type TranscriptState = {
  /** Transcripts read from disk or extracted during this session. */
  transcripts: Record<string, Transcript | null>;
  /** Books whose text is being extracted right now. */
  pending: Record<string, true>;
  /** Speech-to-text progress between 0 and 1, only while Whisper runs. */
  progress: Record<string, number>;
  /** Last error per book, cleared by the next attempt. */
  errors: Record<string, string>;
};

type TranscriptActions = {
  /** Reads the stored transcript of a book, once per session. */
  load: (bookId: string) => Promise<void>;
  /**
   * Extracts the text of a video from its captions. It is stored on disk when
   * the book is in the library, otherwise kept in memory until `persist`.
   */
  extract: (bookId: string, videoId?: string) => Promise<void>;
  /**
   * Gets the text of a book however possible: YouTube captions first, then
   * on-device speech-to-text from the downloaded audio. Also resumes an
   * unfinished speech-to-text job.
   */
  getText: (bookId: string) => Promise<void>;
  /** Stops a running speech-to-text job. The text made so far is kept. */
  cancel: (bookId: string) => void;
  /** Writes a transcript kept in memory to disk, once its book is saved. */
  persist: (bookId: string) => void;
  /** Drops a transcript from memory without touching the disk (an abandoned import). */
  forget: (bookId: string) => void;
  /** Deletes a transcript from memory and disk. */
  remove: (bookId: string) => void;
};

const without = <T>(record: Record<string, T>, key: string): Record<string, T> => {
  const next = { ...record };
  delete next[key];
  return next;
};

const messageOf = (error: unknown, fallback: string): string =>
  error instanceof Error && error.message.length > 0 ? error.message : fallback;

/** Captions are missing or refused: speech-to-text is worth a try. */
const captionsUnavailable = (error: unknown): boolean =>
  error instanceof YouTubeError && ['no-captions', 'not-found', 'unavailable', 'private'].includes(error.code);

/** One running speech-to-text job per book, stopped through its controller. */
const jobs = new Map<string, AbortController>();

/** Like covers, extraction carries on when the user leaves the page that started it. */
export const useTranscriptStore = create<TranscriptState & TranscriptActions>()((set, get) => ({
  transcripts: {},
  pending: {},
  progress: {},
  errors: {},

  load: async (bookId) => {
    if (bookId in get().transcripts) return;
    const transcript = await transcriptService.load(bookId);
    // An extraction may have finished while the file was being read.
    if (bookId in get().transcripts) return;
    set((state) => ({ transcripts: { ...state.transcripts, [bookId]: transcript } }));
  },

  extract: async (bookId, videoId) => {
    const sourceId = videoId ?? useLibraryStore.getState().books[bookId]?.videoId;
    if (!sourceId || get().pending[bookId]) return;

    set((state) => ({ pending: { ...state.pending, [bookId]: true }, errors: without(state.errors, bookId) }));
    try {
      const transcript: Transcript = { ...(await youtubeService.getTranscript(sourceId)), source: 'youtube' };
      if (useLibraryStore.getState().books[bookId]) transcriptService.save(bookId, transcript);
      set((state) => ({ transcripts: { ...state.transcripts, [bookId]: transcript } }));
    } catch (error) {
      set((state) => ({ errors: { ...state.errors, [bookId]: messageOf(error, 'The text could not be extracted.') } }));
    } finally {
      set((state) => ({ pending: without(state.pending, bookId) }));
    }
  },

  getText: async (bookId) => {
    const book = useLibraryStore.getState().books[bookId];
    if (!book || get().pending[bookId]) return;
    await get().load(bookId);
    const existing = get().transcripts[bookId] ?? null;

    // 1. YouTube captions: instant and free. Skipped when Whisper already started.
    if (book.videoId && existing?.source !== 'whisper') {
      set((state) => ({ pending: { ...state.pending, [bookId]: true }, errors: without(state.errors, bookId) }));
      try {
        const captions: Transcript = { ...(await youtubeService.getTranscript(book.videoId)), source: 'youtube' };
        transcriptService.save(bookId, captions);
        set((state) => ({ transcripts: { ...state.transcripts, [bookId]: captions }, pending: without(state.pending, bookId) }));
        return;
      } catch (error) {
        set((state) => ({ pending: without(state.pending, bookId) }));
        if (!captionsUnavailable(error)) {
          set((state) => ({ errors: { ...state.errors, [bookId]: messageOf(error, 'The text could not be extracted.') } }));
          return;
        }
      }
    }

    // 2. Speech-to-text on the phone, from the downloaded audio.
    const controller = new AbortController();
    jobs.set(bookId, controller);
    const player = usePlayerStore.getState();
    const fromSec =
      player.bookId === bookId ? player.positionSec : (useProgressStore.getState().progress[bookId]?.positionSec ?? 0);

    set((state) => ({
      pending: { ...state.pending, [bookId]: true },
      progress: { ...state.progress, [bookId]: 0 },
      errors: without(state.errors, bookId),
    }));
    try {
      await speechToTextService.transcribe({
        book,
        model: useSettingsStore.getState().whisperModel,
        existing,
        fromSec,
        signal: controller.signal,
        onProgress: ({ ratio }) => set((state) => ({ progress: { ...state.progress, [bookId]: ratio } })),
        onWindow: (transcript) => {
          if (useLibraryStore.getState().books[bookId]) transcriptService.save(bookId, transcript);
          set((state) => ({ transcripts: { ...state.transcripts, [bookId]: transcript } }));
        },
      });
    } catch (error) {
      if (!controller.signal.aborted) {
        set((state) => ({ errors: { ...state.errors, [bookId]: messageOf(error, 'The text could not be made.') } }));
      }
    } finally {
      jobs.delete(bookId);
      set((state) => ({ pending: without(state.pending, bookId), progress: without(state.progress, bookId) }));
    }
  },

  cancel: (bookId) => {
    jobs.get(bookId)?.abort();
  },

  persist: (bookId) => {
    const transcript = get().transcripts[bookId];
    if (transcript) transcriptService.save(bookId, transcript);
  },

  forget: (bookId) => {
    set((state) => ({ transcripts: without(state.transcripts, bookId), errors: without(state.errors, bookId) }));
  },

  remove: (bookId) => {
    jobs.get(bookId)?.abort();
    transcriptService.discard(bookId);
    set((state) => ({
      transcripts: { ...state.transcripts, [bookId]: null },
      errors: without(state.errors, bookId),
    }));
  },
}));
