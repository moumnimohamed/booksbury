import type { TranscriptSegment } from '../types/youtube';

/** Lowercase without accents, so "Ecole" finds "École". Keeps the length of each character. */
export const fold = (text: string): string => {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase();
};

/**
 * Indexes of the transcript lines that contain `query`, in reading order.
 * Case and accents are ignored. At most `limit` results.
 */
export const searchSegments = (segments: TranscriptSegment[], query: string, limit = 200): number[] => {
  const needle = fold(query.trim());
  if (needle.length < 2) return [];
  const found: number[] = [];
  for (let i = 0; i < segments.length && found.length < limit; i += 1) {
    if (fold(segments[i].text).includes(needle)) found.push(i);
  }
  return found;
};

/**
 * Folds `text` like `fold`, and records for each folded character the
 * position of the character it came from, so a match found in the folded
 * text can be cut out of the original.
 */
const foldWithMap = (text: string): { folded: string; origin: number[] } => {
  let folded = '';
  const origin: number[] = [];
  let position = 0;
  for (const char of text) {
    const base = fold(char);
    for (const piece of base) {
      folded += piece;
      origin.push(position);
    }
    position += char.length;
  }
  origin.push(position);
  return { folded, origin };
};

/** A line cut around the match, for a result row: the text before, the match, the text after. */
export const snippet = (text: string, query: string, context = 40): { before: string; match: string; after: string } => {
  const needle = fold(query.trim());
  const { folded, origin } = foldWithMap(text);
  const at = needle.length > 0 ? folded.indexOf(needle) : -1;
  if (at < 0) return { before: text.slice(0, context * 2), match: '', after: '' };
  const matchStart = origin[at];
  const matchEnd = origin[at + needle.length];
  const start = Math.max(0, matchStart - context);
  const end = Math.min(text.length, matchEnd + context);
  return {
    before: (start > 0 ? '…' : '') + text.slice(start, matchStart),
    match: text.slice(matchStart, matchEnd),
    after: text.slice(matchEnd, end) + (end < text.length ? '…' : ''),
  };
};
