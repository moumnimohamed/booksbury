import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { parseTime, reminderMessage, toExpoWeekday } from '@/utils/reminder';

/**
 * The weekly review reminder, a local notification scheduled on the phone
 * (no server): it follows the phone's time zone and works in Expo Go. One
 * notification, always under the same id, so scheduling it again replaces it.
 */

const REMINDER_ID = 'weekly-review';
/** Android 8+ shows a notification only through a channel. */
const CHANNEL_ID = 'reminders';
/** Where a tap on the reminder leads (see useNotificationObserver). */
export const REMINDER_URL = '/study?deck=weekly';

// A reminder that fires while Dunkey is open still shows as a banner.
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

let isChannelReady = false;

const ensureChannel = async (): Promise<void> => {
  if (Platform.OS !== 'android' || isChannelReady) return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, { name: 'Review reminders', importance: AndroidImportance.DEFAULT });
  isChannelReady = true;
};

/** Asks for permission to notify. Resolves `true` when it is granted. */
export const requestReminderPermission = async (): Promise<boolean> => {
  await ensureChannel();
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync()).granted;
};

/** Removes the scheduled reminder, if any. */
export const cancelReminder = (): Promise<void> => Notifications.cancelScheduledNotificationAsync(REMINDER_ID).catch(() => undefined);

/**
 * Schedules the reminder every week on `weekday` (1 = Monday) at `time`
 * (`HH:MM`), with the number of words to review. Nothing to review, or no
 * permission: no reminder. Never asks for permission itself.
 */
export const scheduleReminder = async (weekday: number, time: string, wordsToReview: number, learnerName: string | null): Promise<void> => {
  await cancelReminder();
  const message = reminderMessage(wordsToReview, learnerName);
  if (!message) return;
  if (!(await Notifications.getPermissionsAsync()).granted) return;
  await ensureChannel();
  const { hour, minute } = parseTime(time);
  await Notifications.scheduleNotificationAsync({
    identifier: REMINDER_ID,
    content: { ...message, data: { url: REMINDER_URL } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday: toExpoWeekday(weekday), hour, minute, channelId: CHANNEL_ID },
  });
};
