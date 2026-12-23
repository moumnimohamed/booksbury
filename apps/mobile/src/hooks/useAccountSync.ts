import { useEffect } from 'react';
import { AppState } from 'react-native';
import { toast } from 'sonner-native';

import { i18n } from '@/i18n/i18n';
import { restoreSession } from '@/services/appwrite/authService';
import { uploadPhoneCardsOnce, watchCards } from '@/services/appwrite/flashcardSync';
import { fetchAllProgress, fetchSettings } from '@/services/appwrite/learningSync';
import { useAuthStore } from '@/store/authStore';
import { useFlashcardStore } from '@/store/flashcardStore';
import { useLearningStore } from '@/store/learningStore';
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
        toast.error(i18n.t('account.cardsNotUploaded'), { description: error instanceof Error ? error.message : i18n.t('account.cardsNotUploadedDetail') });
      }
      if (!isActive) return;
      unsubscribe = watchCards(
        () => useFlashcardStore.getState().cards,
        (cards) => useFlashcardStore.getState().replaceFromRemote(cards),
        (collections) => useFlashcardStore.setState({ collections }),
        (error) => toast.error(i18n.t('account.cardsNotSynced'), { description: error.message }),
      );
    };
    void start();

    const syncLearning = async (): Promise<void> => {
      try {
        const [progress, settings] = await Promise.all([fetchAllProgress(uid), fetchSettings(uid)]);
        if (isActive) useLearningStore.getState().mergeRemote(progress, settings);
      } catch {
        // Offline: the phone's progress stays, and the queue is sent when the network is back.
        void useLearningStore.getState().flush();
      }
    };
    void syncLearning();
    // Swipes made offline are sent as soon as the app is used again.
    const appStateSubscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void useLearningStore.getState().flush();
    });

    return () => {
      isActive = false;
      unsubscribe?.();
      appStateSubscription.remove();
    };
  }, [uid]);
};
