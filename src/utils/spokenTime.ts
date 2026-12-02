const unit = (count: number, word: string): string => `${count} ${word}${count === 1 ? '' : 's'}`;

/**
 * A position in words for screen readers: `75` becomes "1 minute 15 seconds",
 * `3930` becomes "1 hour 5 minutes 30 seconds". A clock such as "1:15" is
 * read as a time of day.
 */
export const spokenTime = (seconds: number): string => {
  const total = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;

  const parts: string[] = [];
  if (hours > 0) parts.push(unit(hours, 'hour'));
  if (minutes > 0) parts.push(unit(minutes, 'minute'));
  if (secs > 0 || parts.length === 0) parts.push(unit(secs, 'second'));
  return parts.join(' ');
};
