import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { DEFAULT_GENRE_KEYS, GENRES, SUGGESTIONS_PER_GENRE, genreByKey } from '@/constants/categories';
import { isAppwriteConfigured } from '@/services/appwrite/appwrite';
import { fetchSharedCovers, shareCover } from '@/services/appwrite/suggestionCoverSync';
import { CoverError, coverService } from '@/services/cover/coverService';
import { bookIdForVideo } from '@/services/import/importService';
import { storageKey } from '@/services/storage/keyValueStore';
import { youtubeService } from '@/services/youtube/youtubeService';
import { useAuthStore } from '@/store/authStore';
import { useSettingsStore } from '@/store/settingsStore';
import type { BookCover } from '@/types/audiobook';
import { coverQueueOrder } from '@/utils/coverQueueOrder';
import { planSuggestionCovers } from '@/utils/suggestionCoverPlan';

/** A suggested book waiting for its cover. */
export type SuggestionBook = { videoId: string; title: string; author: string };

type SuggestionCoverState = {
  /** Covers by video id: shared ones from Appwrite, or painted here and not shared yet. The only persisted field. */
  covers: Record<string, BookCover>;
  /** Books waiting for a cover, painted one at a time from the front. */
  queue: SuggestionBook[];
  /** The book being painted right now. */
  paintingVideoId: string | null;
  /** Epoch milliseconds until which the image services asked to wait, or `null`. */
  waitUntil: number | null;
  /** How many times the services asked to wait for the book at the front of the queue. */
  headWaitCount: number;
};

type SuggestionCoverActions = {
  /** Queues books for a cover and starts painting. Books with a cover, or already queued, are skipped. */
  enqueue: (books: SuggestionBook[]) => void;
  /** Shows these covers (shared by other phones). A local file it replaces is deleted. */
  adopt: (covers: Record<string, BookCover>) => void;
  /**
   * A copy of a suggestion's cover for the library book made from it, or
   * `null`. A copy, so deleting the book or repainting its cover never
   * removes the file the suggestion still shows, and the other way round.
   */
  copyCoverForBook: (videoId: string, bookId: string) => BookCover | null;
  /** Deletes every cover file and empties the queue. */
  clear: () => void;
};

type SuggestionCoverStore = SuggestionCoverState & SuggestionCoverActions;

/**
 * After this many waits for the same book, it is skipped: the services may
 * stay busy for a long time, and the other books should not wait forever.
 */
const MAX_WAITS_PER_BOOK = 3;

const initialQueueState = { queue: [], paintingVideoId: null, waitUntil: null, headWaitCount: 0 };

/**
 * AI covers for the suggested books on Home and Search. They are the same for
 * every learner, so they live in Appwrite: a signed-in phone paints the ones
 * nobody painted yet, one at a time in the background, and uploads each one.
 * Every other phone reads them. Once every suggestion has a cover, nothing
 * more is painted. Failures are skipped quietly: one toast per cover would be
 * dozens of toasts, and a suggestion without a cover still shows its title.
 */
export const useSuggestionCoverStore = create<SuggestionCoverStore>()(
  persist(
    (set, get) => {
      const dropHead = (): void => {
        set((state) => ({ queue: state.queue.slice(1), paintingVideoId: null, headWaitCount: 0 }));
      };

      const runQueue = async (): Promise<void> => {
        // Before hydration, the saved covers are not known yet and would be painted again.
        if (!useSuggestionCoverStore.persist.hasHydrated()) return;
        // Only a signed-in phone may share a cover: painting one nobody can see again would be wasted.
        if (!canShareCovers()) return;
        if (get().paintingVideoId || get().waitUntil !== null) return;
        const next = get().queue[0];
        if (!next) return;
        if (get().covers[next.videoId]) {
          dropHead();
          void runQueue();
          return;
        }

        set({ paintingVideoId: next.videoId });
        try {
          const painted = await coverService.paintBookCover(
            { id: bookIdForVideo(next.videoId), title: next.title, author: next.author },
            useSettingsStore.getState().kidsMode,
          );
          // `clear()` may have run while the cover was being painted.
          if (get().paintingVideoId !== next.videoId) {
            coverService.discard(painted.cover);
            return;
          }
          set((state) => ({ covers: { ...state.covers, [next.videoId]: painted.cover } }));
          dropHead();
          await shareAndKeep(next, painted.cover);
        } catch (error) {
          if (get().paintingVideoId !== next.videoId) return;
          const retryAfterSec = error instanceof CoverError ? error.retryAfterSec : null;
          if (retryAfterSec !== null && get().headWaitCount < MAX_WAITS_PER_BOOK) {
            const waitMs = (retryAfterSec + 1) * 1000;
            const waitUntil = Date.now() + waitMs;
            set((state) => ({ paintingVideoId: null, waitUntil, headWaitCount: state.headWaitCount + 1 }));
            setTimeout(() => {
              // Cleared or replaced meanwhile.
              if (get().waitUntil !== waitUntil) return;
              set({ waitUntil: null });
              void runQueue();
            }, waitMs);
            return;
          }
          // "No AI can paint right now" or a failed image: this book keeps its title cover.
          dropHead();
        }
        void runQueue();
      };

      /** Uploads a cover painted here. Offline, it stays local and is shared at the next warm-up. */
      const shareAndKeep = async (book: SuggestionBook, cover: BookCover): Promise<void> => {
        try {
          const uid = sharingUid();
          if (!uid) return;
          const shared = await shareCover(uid, book, cover);
          if (get().covers[book.videoId] !== cover) return;
          // Another phone shared this book first: its picture replaces this one.
          if (shared.fileName !== cover.fileName) coverService.discard(cover);
          set((state) => ({ covers: { ...state.covers, [book.videoId]: shared } }));
        } catch {
          // Kept on this phone. `planSuggestionCovers` lists it to share next time.
        }
      };

      return {
        covers: {},
        ...initialQueueState,

        enqueue: (books) => {
          const { covers, queue } = get();
          const queued = new Set(queue.map((book) => book.videoId));
          const added = books.filter((book) => {
            if (covers[book.videoId] || queued.has(book.videoId)) return false;
            queued.add(book.videoId);
            return true;
          });
          if (added.length > 0) set((state) => ({ queue: [...state.queue, ...added] }));
          void runQueue();
        },

        adopt: (covers) => {
          const current = get().covers;
          Object.entries(covers).forEach(([videoId, cover]) => {
            if (current[videoId]?.fileName !== cover.fileName) coverService.discard(current[videoId]);
          });
          set((state) => ({ covers: { ...state.covers, ...covers } }));
        },

        copyCoverForBook: (videoId, bookId) => {
          const cover = get().covers[videoId];
          if (!cover) return null;
          // A shared cover not saved on this phone: the library book shows it from its link.
          if (!cover.fileName) return { url: cover.url, fileName: null, seed: cover.seed, provider: cover.provider };
          try {
            const copy = coverService.saveImage(coverService.imageUri(cover), bookId);
            return { ...copy, url: cover.url, seed: cover.seed, provider: cover.provider };
          } catch {
            // The book keeps its thumbnail and can get a cover from its page.
            return null;
          }
        },

        clear: () => {
          Object.values(get().covers).forEach((cover) => coverService.discard(cover));
          set({ covers: {}, ...initialQueueState });
        },
      };
    },
    {
      name: storageKey('suggestionCovers'),
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ covers }) => ({ covers }),
      merge: (persisted, current) => ({
        ...current,
        covers: { ...(persisted as Partial<SuggestionCoverState> | undefined)?.covers, ...current.covers },
      }),
    },
  ),
);

// Starts the books queued before the saved covers were loaded. `onRehydrateStorage`
// would be too early: zustand calls it before `hasHydrated()` turns true.
useSuggestionCoverStore.persist.onFinishHydration(() => useSuggestionCoverStore.getState().enqueue([]));

/** The painted cover of a suggested video, or `null`. */
export const coverFor =
  (videoId: string) =>
  (state: SuggestionCoverState): BookCover | null =>
    state.covers[videoId] ?? null;

let isWarmingUp = false;

/** A signed-in learner on a build with Appwrite set up: the only case where covers are painted and shared. */
const sharingUid = (): string | null => (isAppwriteConfigured ? (useAuthStore.getState().user?.uid ?? null) : null);
const canShareCovers = (): boolean => sharingUid() !== null;

/** The first books of every genre, the learner's favourite genres first. Searches are cached for the session. */
const findSuggestedBooks = async (): Promise<SuggestionBook[]> => {
  const favorites = useSettingsStore.getState().favoriteGenres;
  const genreKeys = coverQueueOrder(
    GENRES.map((genre) => genre.key),
    favorites.length > 0 ? favorites : DEFAULT_GENRE_KEYS,
  );
  const books: SuggestionBook[] = [];
  // One genre after the other, so YouTube is not asked for eleven searches at once.
  for (const key of genreKeys) {
    const genre = genreByKey(key);
    if (!genre) continue;
    try {
      const videos = await youtubeService.searchOpenBooks(genre.query);
      books.push(...videos.slice(0, SUGGESTIONS_PER_GENRE).map(({ videoId, title, author }) => ({ videoId, title, author })));
    } catch {
      // This genre keeps its title covers. Its shelf shows the search error with a retry button.
    }
  }
  return books;
};

/**
 * Brings the suggestion covers up to date: shows the ones shared in Appwrite,
 * uploads the ones painted here before, and (signed in) paints the rest, one
 * at a time. Once every suggestion has a cover, it only reads. Safe to call
 * at every launch.
 */
export const warmUpSuggestionCovers = async (): Promise<void> => {
  if (isWarmingUp || !isAppwriteConfigured) return;
  isWarmingUp = true;
  try {
    const books = await findSuggestedBooks();
    const byId = new Map(books.map((book) => [book.videoId, book]));
    // Without the shared list, painting could repeat what another phone already did: wait for the next launch.
    const shared = await fetchSharedCovers([...byId.keys()]).catch(() => null);
    if (!shared) return;
    const store = useSuggestionCoverStore.getState();
    const plan = planSuggestionCovers([...byId.keys()], store.covers, shared);
    store.adopt(plan.toAdopt);
    if (!canShareCovers()) return;
    for (const videoId of plan.toShare) {
      const book = byId.get(videoId);
      const cover = useSuggestionCoverStore.getState().covers[videoId];
      if (!book || !cover) continue;
      try {
        const uid = sharingUid();
        if (!uid) return;
        const sharedCover = await shareCover(uid, book, cover);
        useSuggestionCoverStore.getState().adopt({ [videoId]: sharedCover });
      } catch {
        // Tried again at the next warm-up.
      }
    }
    store.enqueue(plan.toPaint.flatMap((videoId) => byId.get(videoId) ?? []));
  } finally {
    isWarmingUp = false;
  }
};
