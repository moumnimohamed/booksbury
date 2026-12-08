import type { TFunction } from 'i18next';

/**
 * The weekly review reminder, as plain values. Pure, so it is tested on its
 * own (tests/reminder.test.mjs). The settings count weekdays from Monday = 1
 * to Sunday = 7, while expo-notifications counts from Sunday = 1.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
/** A Monday, counted in UTC so no time zone shifts the weekday. */
const A_MONDAY = Date.UTC(2024, 0, 1);
const SUNDAY = 7;

/** The seven weekday names in `language`, Monday first. */
const weekdayNames = (language: string, width: 'short' | 'long'): string[] => {
  const formatter = new Intl.DateTimeFormat(language, { weekday: width, timeZone: 'UTC' });
  return Array.from({ length: 7 }, (_, index) => formatter.format(A_MONDAY + index * DAY_MS));
};

/** The weekdays from Monday, named in `language`: "Mon" and "Monday" in English. */
export const weekdayOptions = (language: string): { weekday: number; short: string; long: string }[] => {
  const longNames = weekdayNames(language, 'long');
  return weekdayNames(language, 'short').map((short, index) => ({ weekday: index + 1, short, long: longNames[index] }));
};

/** Monday = 1 ... Sunday = 7 to Expo's Sunday = 1 ... Saturday = 7. */
export const toExpoWeekday = (weekday: number): number => (weekday % 7) + 1;

/** `HH:MM` to hours and minutes. Anything unreadable falls back to 19:00. */
export const parseTime = (time: string): { hour: number; minute: number } => {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  const hour = match ? Number(match[1]) : NaN;
  const minute = match ? Number(match[2]) : NaN;
  if (!(hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59)) return { hour: 19, minute: 0 };
  return { hour, minute };
};

/** Hours and minutes to `HH:MM`. */
export const formatTime = (hour: number, minute: number): string => `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;

/** "Sun 19:00", for the Profile row, with the day named in `language`. An unknown weekday shows as Sunday. */
export const reminderLabel = (weekday: number, time: string, language: string): string => {
  const { hour, minute } = parseTime(time);
  const isWeekday = Number.isInteger(weekday) && weekday >= 1 && weekday <= SUNDAY;
  return `${weekdayNames(language, 'short')[(isWeekday ? weekday : SUNDAY) - 1]} ${formatTime(hour, minute)}`;
};

/** The notification for `count` words to review, or `null` when there is nothing to review. */
export const reminderMessage = (t: TFunction, count: number, name: string | null = null): { title: string; body: string } | null => {
  if (count <= 0) return null;
  return {
    title: t('reminder.notificationTitle'),
    body: name ? t('reminder.notificationBodyNamed', { count, name }) : t('reminder.notificationBody', { count }),
  };
};
