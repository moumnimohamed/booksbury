import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { CoverError, coverService } from '@/services/cover/coverService';
import { translationService } from '@/services/translation/translationService';
import { storageKey } from '@/services/storage/keyValueStore';
import type { BookCover } from '@/types/audiobook';
import type { Flashcard } from '@/types/flashcard';

/** Longest wait accepted before retrying on its own when the image service is busy. */
const MAX_AUTO_RETRY_SEC = 60;

type FlashcardState = {
  /** Most recent first. */
  cards: Flashcard[];
  /** Cards whose image is being generated. Not persisted. */
  painting: Record<string, true>;
  /** Last image error per card. Not persisted. */
  errors: Record<string, string>;
  /** Cards being translated. Not persisted. */
  translating: Record<string, true>;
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
  /** Records a study swipe: known (right) or still learning (left). */
  review: (id: string, known: boolean) => void;
  /** Puts back the study state a card had before a swipe, for "undo". */
  restoreStatus: (id: string, previous: Pick<Flashcard, 'status' | 'reviewedAt'>) => void;
  /** Deletes every card and its image. */
  clear: () => void;
};

const without = <T>(record: Record<string, T>, key: string): Record<string, T> => {
  const next = { ...record };
  delete next[key];
  return next;
};

const wait = (seconds: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, seconds * 1000));

const newId = (): string => `card_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

/** One attempt, plus one more after the wait the service asks for. */
async function illustrateWithRetry(card: Flashcard): Promise<BookCover> {
  try {
    return await coverService.illustrate(card.text, card.id);
  } catch (error) {
    const retryAfter = error instanceof CoverError ? error.retryAfterSec : null;
    if (retryAfter === null || retryAfter > MAX_AUTO_RETRY_SEC) throw error;
    await wait(retryAfter + 1);
    return coverService.illustrate(card.text, card.id);
  }
}

/** Flashcards, persisted with AsyncStorage. Images are files, referenced by name. */
export const useFlashcardStore = create<FlashcardState & FlashcardActions>()(
  persist(
    (set, get) => ({
      cards: [],
      painting: {},
      errors: {},
      translating: {},
      translateErrors: {},

      add: (input) => {
        const card: Flashcard = { ...input, id: newId(), image: null, createdAt: Date.now() };
        set((state) => ({ cards: [card, ...state.cards] }));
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
          errors: without(state.errors, id),
        }));
      },

      generateImage: async (id) => {
        const card = get().cards.find((candidate) => candidate.id === id);
        if (!card || get().painting[id]) return;

        set((state) => ({ painting: { ...state.painting, [id]: true }, errors: without(state.errors, id) }));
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
          const message = error instanceof Error ? error.message : 'The image could not be generated.';
          set((state) => ({ errors: { ...state.errors, [id]: message } }));
        } finally {
          set((state) => ({ painting: without(state.painting, id) }));
        }
      },

      translate: async (id, to) => {
        const card = get().cards.find((candidate) => candidate.id === id);
        if (!card || card.translations?.[to] || get().translating[id]) return;

        set((state) => ({ translating: { ...state.translating, [id]: true }, translateErrors: without(state.translateErrors, id) }));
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
          set((state) => ({ translating: without(state.translating, id) }));
        }
      },

      review: (id, known) => {
        const status = known ? 'known' : 'learning';
        set((state) => ({
          cards: state.cards.map((card) => (card.id === id ? { ...card, status, reviewedAt: Date.now() } : card)),
        }));
      },

      restoreStatus: (id, previous) => {
        set((state) => ({
          cards: state.cards.map((card) =>
            card.id === id ? { ...card, status: previous.status, reviewedAt: previous.reviewedAt } : card,
          ),
        }));
      },

      clear: () => {
        get().cards.forEach((card) => coverService.discard(card.image));
        set({ cards: [], errors: {} });
      },
    }),
    {
      name: storageKey('flashcards'),
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ cards }) => ({ cards }),
    },
  ),
);
