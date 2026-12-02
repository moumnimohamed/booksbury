import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { CoverError, coverService, withRetry } from '@/services/cover/coverService';
import { translationService } from '@/services/translation/translationService';
import { storageKey } from '@/services/storage/keyValueStore';
import { useRewardStore } from '@/store/rewardStore';
import { useSettingsStore } from '@/store/settingsStore';
import type { BookCover } from '@/types/audiobook';
import type { Flashcard } from '@/types/flashcard';
import { schedule, type Rating } from '@/utils/srs';

type FlashcardState = {
  /** Most recent first. */
  cards: Flashcard[];
  /** Cards whose image is being generated. Not persisted. */
  paintingImages: Record<string, true>;
  /** Last image error per card. Not persisted. */
  imageErrors: Record<string, string>;
  /**
   * Cards waiting for the free image service to accept another image: the
   * epoch milliseconds at which the app tries again by itself. Not persisted.
   */
  imageWaits: Record<string, number>;
  /** Cards being translated. Not persisted. */
  translatingCards: Record<string, true>;
  /** Last translation error per card. Not persisted. */
  translateErrors: Record<string, string>;
};

type NewFlashcard = Pick<Flashcard, 'bookId' | 'bookTitle' | 'text' | 'startSec' | 'endSec'>;

/** What the "Add a flashcard" form saves. The translation is in the language `translateTo`. */
export type FlashcardDraft = {
  text: string;
  translation: string;
  translateTo: string;
  image: BookCover | null;
};

type FlashcardActions = {
  add: (card: NewFlashcard) => Flashcard;
  /** Adds a card made by hand in the form. */
  create: (draft: FlashcardDraft) => Flashcard;
  /** Saves the form for an existing card. */
  update: (id: string, draft: FlashcardDraft) => void;
  remove: (id: string) => void;
  /** Generates (or regenerates) the image of a card. */
  generateImage: (id: string) => Promise<void>;
  /** Translates a card to a language, unless that translation is already saved. */
  translate: (id: string, to: string) => Promise<void>;
  /** Records a review rated Again, Hard, Good or Easy: schedules the card and earns XP. Returns the XP. */
  review: (id: string, rating: Rating) => number;
  /** Deletes every card and its image. */
  clear: () => void;
};

const without = <T>(record: Record<string, T>, key: string): Record<string, T> => {
  const next = { ...record };
  delete next[key];
  return next;
};

/** Interval given to cards that were "known" in the swipe game this replaces. */
const KNOWN_INTERVAL_DAYS = 3;

const newId = (): string => `card_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

/** One attempt, plus one more after the wait the service asks for. */
const illustrateWithRetry = (card: Flashcard): Promise<BookCover> =>
  withRetry(() => coverService.illustrate(card.text, card.id, useSettingsStore.getState().kidsMode));

/** Flashcards, persisted with AsyncStorage. Images are files, referenced by name. */
export const useFlashcardStore = create<FlashcardState & FlashcardActions>()(
  persist(
    (set, get) => ({
      cards: [],
      paintingImages: {},
      imageErrors: {},
      imageWaits: {},
      translatingCards: {},
      translateErrors: {},

      add: (input) => {
        const card: Flashcard = { ...input, id: newId(), image: null, createdAt: Date.now() };
        set((state) => ({ cards: [card, ...state.cards] }));
        useRewardStore.getState().award('cardCreated');
        return card;
      },

      create: (draft) => {
        const card: Flashcard = {
          id: newId(),
          bookId: '',
          bookTitle: '',
          text: draft.text.trim(),
          startSec: 0,
          endSec: 0,
          image: draft.image,
          createdAt: Date.now(),
          translations: draft.translation.trim() ? { [draft.translateTo]: draft.translation.trim() } : undefined,
        };
        set((state) => ({ cards: [card, ...state.cards] }));
        useRewardStore.getState().award('cardCreated');
        return card;
      },

      update: (id, draft) => {
        const card = get().cards.find((candidate) => candidate.id === id);
        if (!card) return;
        const text = draft.text.trim();
        // A new photo replaces the old file. New text makes old translations wrong.
        if (card.image && card.image.fileName !== draft.image?.fileName) coverService.discard(card.image);
        const kept = text === card.text ? { ...card.translations } : {};
        const translation = draft.translation.trim();
        if (translation) kept[draft.translateTo] = translation;
        else delete kept[draft.translateTo];
        set((state) => ({
          cards: state.cards.map((candidate) =>
            candidate.id === id ? { ...candidate, text, image: draft.image, translations: kept } : candidate,
          ),
        }));
      },

      remove: (id) => {
        const card = get().cards.find((candidate) => candidate.id === id);
        coverService.discard(card?.image);
        set((state) => ({
          cards: state.cards.filter((candidate) => candidate.id !== id),
          imageErrors: without(state.imageErrors, id),
          imageWaits: without(state.imageWaits, id),
        }));
      },

      generateImage: async (id) => {
        const card = get().cards.find((candidate) => candidate.id === id);
        if (!card || get().paintingImages[id]) return;

        set((state) => ({
          paintingImages: { ...state.paintingImages, [id]: true },
          imageErrors: without(state.imageErrors, id),
          imageWaits: without(state.imageWaits, id),
        }));
        try {
          const image = await illustrateWithRetry(card);
          const current = get().cards.find((candidate) => candidate.id === id);
          // The card may have been deleted while it was being painted.
          if (!current) {
            coverService.discard(image);
            return;
          }
          coverService.discard(current.image);
          set((state) => ({
            cards: state.cards.map((candidate) => (candidate.id === id ? { ...candidate, image } : candidate)),
          }));
        } catch (error) {
          // The free service is busy: wait for it and try again, instead of showing an error.
          if (error instanceof CoverError && error.retryAfterSec !== null) {
            const waitMs = (error.retryAfterSec + 1) * 1000;
            set((state) => ({ imageWaits: { ...state.imageWaits, [id]: Date.now() + waitMs } }));
            setTimeout(() => {
              if (get().imageWaits[id]) void get().generateImage(id);
            }, waitMs);
            return;
          }
          const message = error instanceof Error ? error.message : 'The image could not be generated.';
          set((state) => ({ imageErrors: { ...state.imageErrors, [id]: message } }));
        } finally {
          set((state) => ({ paintingImages: without(state.paintingImages, id) }));
        }
      },

      translate: async (id, to) => {
        const card = get().cards.find((candidate) => candidate.id === id);
        if (!card || card.translations?.[to] || get().translatingCards[id]) return;

        set((state) => ({ translatingCards: { ...state.translatingCards, [id]: true }, translateErrors: without(state.translateErrors, id) }));
        try {
          const text = await translationService.translate(card.text, to);
          set((state) => ({
            cards: state.cards.map((candidate) =>
              candidate.id === id ? { ...candidate, translations: { ...candidate.translations, [to]: text } } : candidate,
            ),
          }));
        } catch (error) {
          const message = error instanceof Error ? error.message : 'The card could not be translated.';
          set((state) => ({ translateErrors: { ...state.translateErrors, [id]: message } }));
        } finally {
          set((state) => ({ translatingCards: without(state.translatingCards, id) }));
        }
      },

      review: (id, rating) => {
        const now = Date.now();
        set((state) => ({
          cards: state.cards.map((card) => (card.id === id ? { ...card, ...schedule(card, rating, now) } : card)),
        }));
        return useRewardStore.getState().award('review');
      },

      clear: () => {
        get().cards.forEach((card) => coverService.discard(card.image));
        set({ cards: [], imageErrors: {}, imageWaits: {} });
      },
    }),
    {
      name: storageKey('flashcards'),
      // Version 2 replaced the "known / learning" status of the swipe game with
      // review dates. A card marked known comes back three days after it was last
      // seen. The others are due at once.
      version: 2,
      migrate: (persisted, version) => {
        const saved = (persisted ?? {}) as { cards?: (Flashcard & { status?: 'learning' | 'known' })[] };
        if (version >= 2 || !saved.cards) return saved as { cards: Flashcard[] };
        const cards = saved.cards.map(({ status, ...card }) =>
          status === 'known' && card.reviewedAt
            ? { ...card, intervalDays: KNOWN_INTERVAL_DAYS, dueAt: card.reviewedAt + KNOWN_INTERVAL_DAYS * 86_400_000 }
            : card,
        );
        return { cards };
      },
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ cards }) => ({ cards }),
    },
  ),
);
