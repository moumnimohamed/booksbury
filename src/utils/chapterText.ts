import type { Chapter } from '../types/audiobook';
import type { TranscriptSegment } from '../types/youtube';

/** Start and end of a chapter on the book's timeline. */
export type ChapterBounds = { startSec: number; endSec: number };

/**
 * A line that starts this much before the chapter still belongs to it:
 * caption timings and chapter timestamps rarely match to the second.
 */
const START_TOLERANCE_SEC = 1;

/**
 * Where a chapter starts and ends. It ends where the next one starts, or at
 * the end of the book. Without chapters, the whole book is one chapter.
 */
export const chapterBounds = (chapters: Chapter[], index: number, totalSec: number): ChapterBounds => {
  const chapter = chapters[index];
  if (!chapter) return { startSec: 0, endSec: Math.max(0, totalSec) };
  const next = chapters[index + 1];
  const endSec = next ? next.startSec : Math.max(totalSec, chapter.startSec + chapter.durationSec);
  return { startSec: chapter.startSec, endSec: Math.max(chapter.startSec, endSec) };
};

/**
 * Indexes of the first and last transcript lines inside a chapter, or `null`
 * when no line falls in it (for example, speech-to-text has not reached it).
 * Segments are sorted by start time.
 */
export const segmentRange = (
  segments: TranscriptSegment[],
  bounds: ChapterBounds,): { first: number; last: number } | null => {
  const from = bounds.startSec - START_TOLERANCE_SEC;
  let first = segments.length;
  let low = 0;
  let high = segments.length - 1;
  // First line starting at or after `from`.
  while (low <= high) {
    const middle = (low + high) >> 1;
    if (segments[middle].startSec >= from) {
      first = middle;
      high = middle - 1;
    } else {
      low = middle + 1;
    }
  }
  // The line just before the chapter end, when the chapter end is known.
  let last = first - 1;
  while (last + 1 < segments.length && (bounds.endSec <= bounds.startSec || segments[last + 1].startSec < bounds.endSec - START_TOLERANCE_SEC)) {
    last += 1;
  }
  return last >= first ? { first, last } : null;
};

/** The text of lines `first..last` joined by spaces, with where each line starts in it. */
export const blockText = (segments: TranscriptSegment[], first: number, last: number): { text: string; starts: number[] } => {
  const starts: number[] = [];
  let text = '';
  for (let i = first; i <= last; i += 1) {
    if (i > first) text += ' ';
    starts.push(text.length);
    text += segments[i].text;
  }
  return { text, starts };
};

/**
 * The lines touched by a text selection, from character offsets in
 * `blockText`. Returns global line indexes, or `null` for an empty selection.
 */
export const linesInSelection = (
  starts: number[],
  first: number,
  selection: { start: number; end: number },): { from: number; to: number } | null => {
  const start = Math.min(selection.start, selection.end);
  const end = Math.max(selection.start, selection.end);
  if (end <= start || starts.length === 0) return null;
  const lineAt = (offset: number): number => {
    let line = 0;
    for (let i = 0; i < starts.length; i += 1) {
      if (starts[i] <= offset) line = i;
    }
    return line;
  };
  return { from: first + lineAt(start), to: first + lineAt(end - 1) };
};
