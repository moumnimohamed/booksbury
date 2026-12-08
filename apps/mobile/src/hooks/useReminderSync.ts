import * as Notifications from 'expo-notifications';
import { useRouter, type Href } from 'expo-router';
import { useEffect } from 'react';

import { useLearnerName } from '@/hooks/useLearnerName';
import { cancelReminder, scheduleReminder } from '@/services/reminder/reminderService';
import { useFlashcardStore } from '@/store/flashcardStore';
import { useLearningStore } from '@/store/learningStore';
import { useSettingsStore } from '@/store/settingsStore';
import { learningCounts } from '@/utils/learning';

/**
 * Keeps the weekly reminder in step with the settings and the number of words
 * to review: rescheduled with the new count after each session or sync, or
 * when the app language changes, and removed when it is turned off or
 * nothing is left to review. Mounted once, in the root layout.
 */
export const useReminderSync = (): void => {
  const cards = useFlashcardStore((state) => state.cards);
  const progress = useLearningStore((state) => state.progress);
  const isEnabled = useLearningStore((state) => state.reminder.isEnabled);
  const weekday = useLearningStore((state) => state.reminder.weekday);
  const time = useLearningStore((state) => state.reminder.time);
  const wordsToReview = learningCounts(cards, progress).toReview;
  const learnerName = useLearnerName();
  // The notification's text is fixed when it is scheduled: a new app language schedules it again.
  const language = useSettingsStore((state) => state.language);

  useEffect(() => {
    void (isEnabled ? scheduleReminder(weekday, time, wordsToReview, learnerName, language) : cancelReminder()).catch(() => undefined);
  }, [isEnabled, weekday, time, wordsToReview, learnerName, language]);
};

/**
 * Opens the screen a tapped notification points to (`data.url`), including
 * the tap that launched the app. Mounted once, in the root layout.
 */
export const useNotificationObserver = (): void => {
  const router = useRouter();

  useEffect(() => {
    const open = (response: Notifications.NotificationResponse | null): void => {
      const url = response?.notification.request.content.data?.url;
      if (typeof url !== 'string') return;
      router.push(url as Href);
      Notifications.clearLastNotificationResponse();
    };
    open(Notifications.getLastNotificationResponse());
    const subscription = Notifications.addNotificationResponseReceivedListener(open);
    return () => subscription.remove();
  }, [router]);
};
