import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_COLLECTION_ID, cardsInCollection, type CardCollection } from '@booksbury/shared';
import { importCards, MAX_COLLECTION_CARDS, type CsvCard } from '@booksbury/shared/csv';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { toast } from 'sonner-native';

import { i18n } from '@/i18n/i18n';
import { createCollection, deleteCard, deleteRemoteImage, saveCard } from '@/services/appwrite/flashcardSync';
import { CoverError, coverService, withRetry, type PaintResult } from '@/services/cover/coverService';
import { toastPainted } from '@/services/cover/paintToast';
import { translationService } from '@/services/translation/translationService';
import { storageKey } from '@/services/storage/keyValueStore';
import { useAuthStore } from '@/store/authStore';
import { useLearningStore } from '@/store/learningStore';
import { useRewardStore } from '@/store/rewardStore';
import { useSettingsStore } from '@/store/settingsStore';
import type { BookCover } from '@/types/audiobook';
import type { Flashcard } from '@/types/flashcard';
import { skippedSummary } from '@/utils/imageProviderChain';

type FlashcardState = {
  collections: CardCollection[];
  selectedCollectionId: string;
  /** Most recent first. */
  cards: Flashcard[];
  /** Cards whose image is being generated. Not persisted. */
  paintingImages: Record<string, true>;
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
  collectionId: string;
  text: string;
  translation: string;
  translateTo: string;
  image: BookCover | null;
};

type FlashcardActions = {
  selectCollection: (id: string) => void;
  addCollection: (name: string) => Promise<void>;
  importCsv: (rows: CsvCard[], collectionId: string, translateTo: string, progress: (done: number) => void,
    onRateLimit: (waitSeconds: number) => void) =>
    Promise<{ saved: Flashcard[]; error: unknown }>;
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
  /** Deletes every card and its image from this phone (not from the account). */
  clear: () => void;
  /** Replaces the phone copy with the cards of the account (live from Appwrite). */
  replaceFromRemote: (cards: Flashcard[]) => void;
};

const without = <T>(record: Record<string, T>, key: string): Record<string, T> => {
  const next = { ...record };
  delete next[key];
  return next;
};

/** Interval given to cards that were "known" in the swipe game this replaces. */
const KNOWN_INTERVAL_DAYS = 3;

const newId = (): string => `card_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

const cardFromDraft = (draft: FlashcardDraft): Flashcard => ({
  id: newId(),
  ...(draft.collectionId !== DEFAULT_COLLECTION_ID && { collectionId: draft.collectionId }),
  bookId: '',
  bookTitle: '',
  text: draft.text.trim(),
  startSec: 0,
  endSec: 0,
  image: draft.image,
  createdAt: Date.now(),
  translations: draft.translation.trim() ? { [draft.translateTo]: draft.translation.trim() } : undefined,
  origin: 'form',
});

/** Long enough to read what each AI answered. */
const ERROR_TOAST_MS = 10_000;

/**
 * Sends a card to the signed-in account (Appwrite is the source of truth).
 * Signed out, the card stays on the phone and is uploaded at the next sign-in.
 * When its picture gets uploaded, the phone copy keeps the picture's file id.
 */
const pushCard = (card: Flashcard): void => {
  const uid = useAuthStore.getState().user?.uid;
  if (!uid) return;
  void saveCard(uid, card)
    .then((saved) => {
      if (saved.image?.remoteFileId === card.image?.remoteFileId) return;
      useFlashcardStore.setState((state) => ({
        cards: state.cards.map((candidate) => (candidate.id === saved.id ? { ...candidate, image: saved.image } : candidate)),
      }));
    })
    .catch((error: unknown) =>
      toast.error(i18n.t('flashcards.notSavedTitle'), { description: error instanceof Error ? error.message : i18n.t('flashcards.tryLater') }),
    );
};

/** The card with this id, once the store has changed (for the push after `set`). */
const cardById = (id: string): Flashcard | undefined => useFlashcardStore.getState().cards.find((card) => card.id === id);

/** One attempt, plus one more after the wait the service asks for. */
const illustrateWithRetry = (card: Flashcard): Promise<PaintResult> =>
  withRetry(() => coverService.illustrate(card.text, card.id, useSettingsStore.getState().kidsMode));

/**
 * Flashcards. Appwrite is the source of truth when signed in (see
 * flashcardSync.ts): every change is sent there, and the live copy from
 * Appwrite replaces this one. The copy is also kept with AsyncStorage, so
 * cards show offline and open fast.
 */
export const useFlashcardStore = create<FlashcardState & FlashcardActions>()(
  persist(
    (set, get) => ({
      cards: [],
      collections: [],
      selectedCollectionId: DEFAULT_COLLECTION_ID,
      selectCollection: (selectedCollectionId) => set({ selectedCollectionId }),
      addCollection: async (name) => {
        const uid = useAuthStore.getState().user?.uid;
        if (!uid) throw new Error(i18n.t('library.signInToAddFlashcards'));
        const item = await createCollection(uid, name);
        if (uid !== useAuthStore.getState().user?.uid) return;
        set((state) => ({
          collections: [...state.collections.filter((other) => other.id !== item.id), item],
          selectedCollectionId: item.id,
        }));
      },
      importCsv: async (rows, collectionId, translateTo, progress, onRateLimit) => {
        const uid = useAuthStore.getState().user?.uid;
        if (cardsInCollection(get().cards, collectionId).length + rows.length > MAX_COLLECTION_CARDS)
          throw new Error(i18n.t('flashcards.csvCollectionLimit'));
        const pending = new WeakMap<CsvCard, Flashcard>();
        const result = await importCards(rows, async (row) => {
          if (!uid || useAuthStore.getState().user?.uid !== uid) throw new Error(i18n.t('library.signInToAddFlashcards'));
          let card = pending.get(row);
          if (!card) {
            card = cardFromDraft({ ...row, image: null, collectionId, translateTo });
            pending.set(row, card);
          }
          return saveCard(uid, card);
        }, progress, { onRateLimit });
        if (uid && uid === useAuthStore.getState().user?.uid) {
          // Realtime may already have delivered some or all of these rows.
          const ids = new Set(get().cards.map((card) => card.id));
          set({ cards: [...result.saved.filter((card) => !ids.has(card.id)).reverse(), ...get().cards] });
        }
        return result;
      },
      paintingImages: {},
      imageWaits: {},
      translatingCards: {},
      translateErrors: {},

      add: (input) => {
        const card: Flashcard = { ...input, id: newId(), image: null, origin: 'reader', createdAt: Date.now() };
        set((state) => ({ cards: [card, ...state.cards] }));
        pushCard(card);
        useRewardStore.getState().award('cardCreated');
        return card;
      },

      create: (draft) => {
        const card = cardFromDraft(draft);
        set((state) => ({ cards: [card, ...state.cards], selectedCollectionId: draft.collectionId }));
        pushCard(card);
        useRewardStore.getState().award('cardCreated');
        return card;
      },

      update: (id, draft) => {
        const card = get().cards.find((candidate) => candidate.id === id);
        if (!card) return;
        const text = draft.text.trim();
        // A new photo replaces the old file. New text makes old translations wrong.
        if (card.image && card.image.fileName !== draft.image?.fileName) {
          coverService.discard(card.image);
          void deleteRemoteImage(card.image);
        }
        const kept = text === card.text ? { ...card.translations } : {};
        const translation = draft.translation.trim();
        if (translation) kept[draft.translateTo] = translation;
        else delete kept[draft.translateTo];
        // Send null only when moving back, so legacy projects can still edit Default.
        const collectionId = draft.collectionId === DEFAULT_COLLECTION_ID ? (card.collectionId ? null : undefined) : draft.collectionId;
        set((state) => ({
          selectedCollectionId: draft.collectionId,
          cards: state.cards.map((candidate) => (candidate.id === id ? { ...candidate, collectionId, text, image: draft.image, translations: kept } : candidate)),
        }));
        const updated = cardById(id);
        if (updated) pushCard(updated);
      },

      remove: (id) => {
        const card = get().cards.find((candidate) => candidate.id === id);
        coverService.discard(card?.image);
        if (useAuthStore.getState().user && card) {
          void deleteCard(card).catch(() => toast.error(i18n.t('flashcards.notDeletedTitle'), { description: i18n.t('flashcards.tryLater') }));
        }
        set((state) => ({
          cards: state.cards.filter((candidate) => candidate.id !== id),
          imageWaits: without(state.imageWaits, id),
        }));
        useLearningStore.getState().forget(id);
      },

      generateImage: async (id) => {
        const card = get().cards.find((candidate) => candidate.id === id);
        if (!card || get().paintingImages[id]) return;

        set((state) => ({
          paintingImages: { ...state.paintingImages, [id]: true },
          imageWaits: without(state.imageWaits, id),
        }));
        try {
          const painted = await illustrateWithRetry(card);
          const image = painted.cover;
          const current = get().cards.find((candidate) => candidate.id === id);
          // The card may have been deleted while it was being painted.
          if (!current) {
            coverService.discard(image);
            return;
          }
          coverService.discard(current.image);
          void deleteRemoteImage(current.image);
          set((state) => ({
            cards: state.cards.map((candidate) => (candidate.id === id ? { ...candidate, image } : candidate)),
          }));
          const withImage = cardById(id);
          if (withImage) pushCard(withImage);
          toastPainted(i18n.t('flashcards.pictureReady'), painted);
        } catch (error) {
          // The free services are busy: wait for them and try again, instead of showing an error.
          if (error instanceof CoverError && error.retryAfterSec !== null) {
            const waitMs = (error.retryAfterSec + 1) * 1000;
            set((state) => ({ imageWaits: { ...state.imageWaits, [id]: Date.now() + waitMs } }));
            // Say why each AI was skipped: a paid AI that failed (no credit, refused key) needs the learner, not a wait.
            const reasons = skippedSummary(error.failures);
            toast.info(i18n.t('flashcards.servicesBusyTitle'), {
              description: reasons ? i18n.t('flashcards.servicesBusyReasons', { reasons }) : i18n.t('flashcards.servicesBusyBody'),
              duration: ERROR_TOAST_MS,
            });
            setTimeout(() => {
              if (get().imageWaits[id]) void get().generateImage(id);
            }, waitMs);
            return;
          }
          const reasons = error instanceof CoverError ? skippedSummary(error.failures) : '';
          toast.error(i18n.t('flashcards.noPictureTitle'), {
            description: reasons || (error instanceof Error ? error.message : i18n.t('flashcards.imageNotGenerated')),
            duration: ERROR_TOAST_MS,
          });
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
          const translated = cardById(id);
          if (translated) pushCard(translated);
        } catch (error) {
          const message = error instanceof Error ? error.message : i18n.t('flashcards.cardNotTranslated');
          set((state) => ({ translateErrors: { ...state.translateErrors, [id]: message } }));
        } finally {
          set((state) => ({ translatingCards: without(state.translatingCards, id) }));
        }
      },

      clear: () => {
        get().cards.forEach((card) => coverService.discard(card.image));
        set({ cards: [], collections: [], selectedCollectionId: DEFAULT_COLLECTION_ID, imageWaits: {} });
      },

      replaceFromRemote: (cards) => set({ cards }),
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
      partialize: ({ cards, collections }) => ({ cards, collections }),
    },
  ),
);
