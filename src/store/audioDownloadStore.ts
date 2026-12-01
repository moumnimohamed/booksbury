import { create } from 'zustand';

import { audioSourceService, type DownloadProgress } from '@/services/audio/audioSourceService';
import { playerService } from '@/services/audio/playerService';
import type { AudioSource } from '@/types/audiobook';

import { useLibraryStore } from './libraryStore';

/** What a download needs. The book does not have to be in the library yet. */
export type DownloadTarget = { id: string; videoId: string; title: string };

type AudioDownloadState = {
  /** Books whose audio is being downloaded, with the bytes received so far. */
  active: Record<string, DownloadProgress>;
  /**
   * Finished downloads of books that are not in the library yet (an import
   * that has not been saved). Attached when the book is saved.
   */
  staged: Record<string, AudioSource>;
  /** Last error per book, cleared by the next attempt. */
  errors: Record<string, string>;
};

type AudioDownloadActions = {
  /**
   * Downloads the YouTube audio of a book. When the book is in the library the
   * audio is attached right away, otherwise it is staged.
   */
  start: (target: DownloadTarget | string) => Promise<void>;
  cancel: (bookId: string) => void;
  /** Hands over a staged download and forgets it. */
  takeStaged: (bookId: string) => AudioSource | null;
  /** Deletes a staged download that will not be used. */
  discardStaged: (bookId: string) => void;
};

const without = <T>(record: Record<string, T>, key: string): Record<string, T> => {
  const next = { ...record };
  delete next[key];
  return next;
};

/** Kept outside the state: they are not rendered and must not trigger updates. */
const controllers = new Map<string, AbortController>();

/**
 * Downloads run outside of any screen, so they carry on when the user leaves
 * the page that started them. They stop when the app is closed.
 */
export const useAudioDownloadStore = create<AudioDownloadState & AudioDownloadActions>()((set, get) => ({
  active: {},
  staged: {},
  errors: {},

  start: async (input) => {
    const target = typeof input === 'string' ? useLibraryStore.getState().books[input] : input;
    if (!target || controllers.has(target.id)) return;
    const bookId = target.id;

    const controller = new AbortController();
    controllers.set(bookId, controller);
    set((state) => ({
      active: { ...state.active, [bookId]: { receivedBytes: 0, totalBytes: 0 } },
      errors: without(state.errors, bookId),
    }));

    try {
      const source = await audioSourceService.downloadFromYouTube(
        target,
        (progress) => set((state) => ({ active: { ...state.active, [bookId]: progress } })),
        controller.signal,
      );
      if (controller.signal.aborted) {
        audioSourceService.discard(source);
        return;
      }
      if (useLibraryStore.getState().books[bookId]) {
        await useLibraryStore.getState().setAudioSource(bookId, source);
        await playerService.reloadIfLoaded(bookId);
      } else {
        get().discardStaged(bookId);
        set((state) => ({ staged: { ...state.staged, [bookId]: source } }));
      }
    } catch (error) {
      if (controller.signal.aborted) return;
      const message = error instanceof Error ? error.message : 'The audio could not be downloaded.';
      set((state) => ({ errors: { ...state.errors, [bookId]: message } }));
    } finally {
      controllers.delete(bookId);
      set((state) => ({ active: without(state.active, bookId) }));
    }
  },

  cancel: (bookId) => {
    controllers.get(bookId)?.abort();
  },

  takeStaged: (bookId) => {
    const source = get().staged[bookId] ?? null;
    if (source) set((state) => ({ staged: without(state.staged, bookId) }));
    return source;
  },

  discardStaged: (bookId) => {
    const source = get().staged[bookId];
    if (!source) return;
    audioSourceService.discard(source);
    set((state) => ({ staged: without(state.staged, bookId) }));
  },
}));
