import { useEffect } from 'react';
import { toast } from 'sonner-native';

import { restoreSession } from '@/services/appwrite/authService';
import { uploadPhoneCardsOnce, watchCards } from '@/services/appwrite/flashcardSync';
import { useAuthStore } from '@/store/authStore';
import { useFlashcardStore } from '@/store/flashcardStore';
import { warmUpSuggestionCovers } from '@/store/suggestionCoverStore';

/**
 * Reads the Appwrite session at launch, and while someone is signed in keeps
 * the flashcards in step with their account: the cards made on this phone
 * before signing in are uploaded once, then the account's copy (including
 * cards added from the Chrome extension or another phone) replaces the
 * phone's, live. Mounted once, in the root layout.
 */
export const useAccountSync = (): void => {
  const uid = useAuthStore((state) => state.user?.uid ?? null);

  useEffect(() => {
    void restoreSession();
  }, []);

  useEffect(() => {
    if (!uid) return;
    // Signed in, this phone may now paint the suggestion covers nobody painted yet.
    void warmUpSuggestionCovers();
    let isActive = true;
    let unsubscribe: (() => void) | null = null;

    const start = async (): Promise<void> => {
      try {
        await uploadPhoneCardsOnce(uid, useFlashcardStore.getState().cards);
      } catch (error) {
        toast.error('Cards not uploaded yet', { description: error instanceof Error ? error.message : 'They will be tried again next time.' });
      }
      if (!isActive) return;
      unsubscribe = watchCards(
        () => useFlashcardStore.getState().cards,
        (cards) => useFlashcardStore.getState().replaceFromRemote(cards),
        (error) => toast.error('Cards not synced', { description: error.message }),
      );
    };
    void start();

    return () => {
      isActive = false;
      unsubscribe?.();
    };
  }, [uid]);
};
