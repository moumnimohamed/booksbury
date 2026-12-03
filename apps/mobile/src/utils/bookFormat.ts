import type { Audiobook, PlaybackProgress } from '../types/audiobook';
import { formatDuration, progressRatio } from './time';

const plural = (count: number, word: string): string => `${count} ${word}${count === 1 ? '' : 's'}`;

export const chapterCountLabel = (book: Audiobook): string => {
  return plural(book.chapters.length, 'chapter');
};

export const progressPercent = (progress: PlaybackProgress | undefined): number => {
  if (!progress) return 0;
  if (progress.finished) return 100;
  return Math.round(progressRatio(progress.positionSec, progress.durationSec) * 100);
};

/** One line summary for list rows, for example "12 chapters · 5h 20m · 40%". */
export const bookMeta = (book: Audiobook, progress?: PlaybackProgress): string => {
  const parts = [chapterCountLabel(book)];
  if (book.durationSec > 0) parts.push(formatDuration(book.durationSec));
  if (progress?.finished) {
    parts.push('Finished');
  } else if (progress && progress.positionSec > 0) {
    parts.push(`${progressPercent(progress)}%`);
  } else if (!book.audioSource) {
    parts.push('No audio yet');
  }
  return parts.join(' · ');
};

export const formatDate = (iso: string | number | null): string => {
  if (iso === null) return 'Unknown';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Unknown';
  return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
};

export const publishedYear = (iso: string | null): string => {
  if (!iso) return '-';
  const year = new Date(iso).getFullYear();
  return Number.isNaN(year) ? '-' : String(year);
};

/** A size in bytes as whole megabytes, for download progress. */
export const formatMegabytes = (bytes: number): string => `${Math.round(bytes / (1024 * 1024))} MB`;

/** `true` when the lowercase `needle` is in the title, the author or a chapter title of the book. */
export const matchesBook = (book: Audiobook, needle: string): boolean =>
  book.title.toLowerCase().includes(needle) ||
  book.author.toLowerCase().includes(needle) ||
  book.chapters.some((chapter) => chapter.title.toLowerCase().includes(needle));
