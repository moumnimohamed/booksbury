import type { TFunction } from 'i18next';

const pad = (value: number): string => String(value).padStart(2, '0');

const safeSeconds = (seconds: number): number => (Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0);

/** `75` becomes `1:15`, `3930` becomes `1:05:30`. */
export const formatClock = (seconds: number): string => {
  const total = safeSeconds(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(secs)}` : `${minutes}:${pad(secs)}`;
};

/** `54000` becomes `15h`, `19200` becomes `5h 20m`, `2700` becomes `45m`. */
export const formatDuration = (seconds: number): string => {
  const total = safeSeconds(seconds);
  if (total === 0) return '0m';
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  if (hours === 0) return minutes === 0 ? `${total}s` : `${minutes}m`;
  return minutes === 0 ? `${hours}h` : `${hours}h ${minutes}m`;
};

/** Parses an ISO 8601 duration such as `PT1H5M30S` into seconds. */
export const parseIsoDuration = (value: string): number => {
  const match = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(value);
  if (!match) return 0;
  const [, days, hours, minutes, seconds] = match;
  return Number(days ?? 0) * 86400 + Number(hours ?? 0) * 3600 + Number(minutes ?? 0) * 60 + Number(seconds ?? 0);
};

export const clamp = (value: number, min: number, max: number): number => {
  return Math.min(Math.max(value, min), Math.max(min, max));
};

/** Progress between 0 and 1, safe against unknown durations. */
export const progressRatio = (positionSec: number, durationSec: number): number => {
  if (!(durationSec > 0)) return 0;
  return clamp(positionSec / durationSec, 0, 1);
};

/** "morning", "afternoon" or "evening" for an hour of the day (0 to 23), in the app language. */
export const partOfDay = (hour: number, t: TFunction): string => {
  if (hour < 12) return t('ui.morning');
  if (hour < 18) return t('ui.afternoon');
  return t('ui.evening');
};
