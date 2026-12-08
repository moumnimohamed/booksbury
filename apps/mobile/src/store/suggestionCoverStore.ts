import AsyncStorage from '@react-native-async-storage/async-storage';
import { toast } from 'sonner-native';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { SUGGESTIONS_PER_GENRE, genreByKey, genresFor, shelfGenreKeys } from '@/constants/categories';
import { i18n } from '@/i18n/i18n';
import { isAppwriteConfigured } from '@/services/appwrite/appwrite';
import { fetchSharedCovers, replaceSharedCover, shareCover } from '@/services/appwrite/suggestionCoverSync';
import { CoverError, coverService } from '@/services/cover/coverService';
import { toastPainted } from '@/services/cover/paintToast';
import { bookIdForVideo } from '@/services/import/importService';
import { storageKey } from '@/services/storage/keyValueStore';
import { youtubeService } from '@/services/youtube/youtubeService';
import { useAuthStore } from '@/store/authStore';
import { useSettingsStore } from '@/store/settingsStore';
import type { BookCover } from '@/types/audiobook';
import { coverQueueOrder } from '@/utils/coverQueueOrder';
import { errorMessage } from '@/utils/errors';
import { skippedSummary } from '@/utils/imageProviderChain';
import { planSuggestionCovers } from '@/utils/suggestionCoverPlan';

/** A suggested book, as its cover needs it. */
export type SuggestionBook = { videoId: string; title: string; author: string };

type SuggestionCoverState = {
  /** Covers by video id: shared ones from Appwrite, or painted here and not shared yet. The only persisted field. */
  covers: Record<string, BookCover>;
  /** Suggestions whose cover is being painted by hand right now. */
  paintingVideoIds: Record<string, true>;
};

type SuggestionCoverActions = {
  /** Shows these covers (shared in Appwrite). A local file it replaces is deleted. */
  adopt: (covers: Record<string, BookCover>) => void;
  /**
   * Paints a new cover for a suggestion and saves it in Appwrite for every
   * learner, replacing the one before. Started by hand, from the card.
   */
  paint: (book: SuggestionBook) => Promise<void>;
  /**
   * A copy of a suggestion's cover for the library book made from it, or
   * `null`. A copy, so deleting the book or repainting its cover never
   * removes the file the suggestion still shows, and the other way round.
   */
  copyCoverForBook: (videoId: string, bookId: string) => BookCover | null;
  /** Deletes every cover file on this phone. */
  clear: () => void;
};

type SuggestionCoverStore = SuggestionCoverState & SuggestionCoverActions;

/** Long enough to read what each AI answered. */
const ERROR_TOAST_MS = 10_000;

/** The signed-in learner on a build with Appwrite set up, or `null`: only they may save a shared cover. */
const sharingUid = (): string | null => (isAppwriteConfigured ? (useAuthStore.getState().user?.uid ?? null) : null);

/**
 * AI covers for the suggested books on Home and Search. They are the same for
 * every learner, so they live in Appwrite and every phone reads them. They
 * are painted by hand, one card at a time (see CAN_EDIT_SUGGESTION_COVERS),
 * and each new cover replaces the shared one. Nothing is painted in the
 * background.
 */
export const useSuggestionCoverStore = create<SuggestionCoverStore>()(
  persist(
    (set, get) => ({
      covers: {},
      paintingVideoIds: {},

      adopt: (covers) => {
        const current = get().covers;
        Object.entries(covers).forEach(([videoId, cover]) => {
          if (current[videoId]?.fileName !== cover.fileName) coverService.discard(current[videoId]);
        });
        set((state) => ({ covers: { ...state.covers, ...covers } }));
      },

      paint: async (book) => {
        if (get().paintingVideoIds[book.videoId]) return;
        const uid = sharingUid();
        if (!uid) {
          toast.error(i18n.t('ai.signInFirst'), { description: i18n.t('ai.sharedCoversNeedAccount') });
          return;
        }
        set((state) => ({ paintingVideoIds: { ...state.paintingVideoIds, [book.videoId]: true } }));
        try {
          const painted = await coverService.paintBookCover(
            { id: bookIdForVideo(book.videoId), title: book.title, author: book.author },
            useSettingsStore.getState().kidsMode,
          );
          let shared: BookCover;
          try {
            shared = await replaceSharedCover(uid, book, painted.cover, get().covers[book.videoId]?.remoteFileId ?? null);
          } catch (error) {
            coverService.discard(painted.cover);
            toast.error(i18n.t('ai.coverNotSaved'), { description: errorMessage(error, i18n.t('ai.coverNotSavedDetail')) });
            return;
          }
          get().adopt({ [book.videoId]: shared });
          toastPainted(book.title, painted);
        } catch (error) {
          const reasons = error instanceof CoverError ? skippedSummary(error.failures) : '';
          toast.error(i18n.t('ai.noCover'), {
            description: reasons || errorMessage(error, i18n.t('ai.coverNotPainted')),
            duration: ERROR_TOAST_MS,
          });
        } finally {
          set((state) => {
            const { [book.videoId]: _done, ...rest } = state.paintingVideoIds;
            return { paintingVideoIds: rest };
          });
        }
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
        set({ covers: {}, paintingVideoIds: {} });
      },
    }),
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

/** The cover of a suggested video, or `null`. */
export const coverFor =
  (videoId: string) =>
  (state: SuggestionCoverState): BookCover | null =>
    state.covers[videoId] ?? null;

/** `true` while the cover of a suggested video is being painted by hand. */
export const isPaintingCover =
  (videoId: string) =>
  (state: SuggestionCoverState): boolean =>
    !!state.paintingVideoIds[videoId];

let isWarmingUp = false;

/** The first books of every genre, the learner's favourite genres first. Searches are cached for the session. */
const findSuggestedBooks = async (): Promise<SuggestionBook[]> => {
  const { favoriteGenres, language } = useSettingsStore.getState();
  // The shelves of the app language: their books are the ones on screen.
  const genreKeys = coverQueueOrder(
    genresFor(language).map((genre) => genre.key),
    shelfGenreKeys(favoriteGenres, language),
  );
  const books: SuggestionBook[] = [];
  // One genre after the other, so YouTube is not asked for a dozen searches at once.
  for (const key of genreKeys) {
    const genre = genreByKey(key, language);
    if (!genre) continue;
    try {
      const videos = await youtubeService.searchGenre(genre);
      books.push(...videos.slice(0, SUGGESTIONS_PER_GENRE).map(({ videoId, title, author }) => ({ videoId, title, author })));
    } catch {
      // This genre keeps its title covers. Its shelf shows the search error with a retry button.
    }
  }
  return books;
};

/**
 * Brings the suggestion covers up to date: shows the ones shared in Appwrite,
 * and (signed in) uploads the ones painted on this phone before that nobody
 * shared. Paints nothing. Safe to call at every launch.
 */
export const warmUpSuggestionCovers = async (): Promise<void> => {
  if (isWarmingUp || !isAppwriteConfigured) return;
  isWarmingUp = true;
  try {
    const books = await findSuggestedBooks();
    const byId = new Map(books.map((book) => [book.videoId, book]));
    const shared = await fetchSharedCovers([...byId.keys()]).catch(() => null);
    if (!shared) return;
    const store = useSuggestionCoverStore.getState();
    const plan = planSuggestionCovers([...byId.keys()], store.covers, shared);
    store.adopt(plan.toAdopt);
    const uid = sharingUid();
    if (!uid) return;
    for (const videoId of plan.toShare) {
      const book = byId.get(videoId);
      const cover = useSuggestionCoverStore.getState().covers[videoId];
      if (!book || !cover) continue;
      try {
        useSuggestionCoverStore.getState().adopt({ [videoId]: await shareCover(uid, book, cover) });
      } catch {
        // Tried again at the next warm-up.
      }
    }
  } finally {
    isWarmingUp = false;
  }
};
