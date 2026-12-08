import type { TFunction } from 'i18next';

/**
 * A position in words for screen readers: `75` becomes "1 minute 15 seconds",
 * `3930` becomes "1 hour 5 minutes 30 seconds". A clock such as "1:15" is
 * read as a time of day.
 */
export const spokenTime = (seconds: number, t: TFunction): string => {
  const total = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;

  const parts: string[] = [];
  if (hours > 0) parts.push(t('ui.spokenHours', { count: hours }));
  if (minutes > 0) parts.push(t('ui.spokenMinutes', { count: minutes }));
  if (secs > 0 || parts.length === 0) parts.push(t('ui.spokenSeconds', { count: secs }));
  return parts.join(' ');
};
