/**
 * The weekly review reminder, as plain values. Pure, so it is tested on its
 * own (tests/reminder.test.mjs). The settings count weekdays from Monday = 1
 * to Sunday = 7, while expo-notifications counts from Sunday = 1.
 */

export const WEEKDAYS: readonly { weekday: number; short: string; long: string }[] = [
  { weekday: 1, short: 'Mon', long: 'Monday' },
  { weekday: 2, short: 'Tue', long: 'Tuesday' },
  { weekday: 3, short: 'Wed', long: 'Wednesday' },
  { weekday: 4, short: 'Thu', long: 'Thursday' },
  { weekday: 5, short: 'Fri', long: 'Friday' },
  { weekday: 6, short: 'Sat', long: 'Saturday' },
  { weekday: 7, short: 'Sun', long: 'Sunday' },
];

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

/** "Sun 19:00", for the Profile row. */
export const reminderLabel = (weekday: number, time: string): string => {
  const { hour, minute } = parseTime(time);
  return `${WEEKDAYS.find((day) => day.weekday === weekday)?.short ?? 'Sun'} ${formatTime(hour, minute)}`;
};

/** The notification for `count` words to review, or `null` when there is nothing to review. */
export const reminderMessage = (count: number, name: string | null = null): { title: string; body: string } | null => {
  if (count <= 0) return null;
  const words = count === 1 ? '1 word' : `${count} words`;
  return {
    title: 'Weekly review',
    body: name ? `Yalla ${name}, you have ${words} to review.` : `You have ${words} to review. Yalla!`,
  };
};
