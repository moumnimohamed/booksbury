/** A stretch of a text as character offsets. `end` is exclusive. */
export type TextRange = { start: number; end: number };

/** A piece of a line that is either marked or plain. */
export type TextRun = { text: string; isMarked: boolean };

const WORD_CHAR = /[\p{L}\p{N}]/u;

/** `true` when position `at` does not cut a word in two. */
const isWordEdge = (text: string, at: number): boolean => {
  if (at <= 0 || at >= text.length) return true;
  return !(WORD_CHAR.test(text[at - 1]) && WORD_CHAR.test(text[at]));
};

/**
 * Where any of `phrases` occurs in `text` as whole words, as merged ranges in
 * reading order. Used to underline the passages already saved as flashcards:
 * the card "cat" marks "cat", not the start of "category".
 */
export const markRanges = (text: string, phrases: readonly string[]): TextRange[] => {
  const found: TextRange[] = [];
  for (const phrase of phrases) {
    if (phrase.length === 0) continue;
    let at = text.indexOf(phrase);
    while (at >= 0) {
      const end = at + phrase.length;
      if (isWordEdge(text, at) && isWordEdge(text, end)) found.push({ start: at, end });
      at = text.indexOf(phrase, end);
    }
  }
  found.sort((a, b) => a.start - b.start);

  const merged: TextRange[] = [];
  for (const range of found) {
    const previous = merged[merged.length - 1];
    if (previous && range.start <= previous.end) {
      previous.end = Math.max(previous.end, range.end);
    } else {
      merged.push({ ...range });
    }
  }
  return merged;
};

/**
 * Cuts the characters `from..to` of `text` into marked and plain runs.
 * `ranges` come from `markRanges`: sorted and not overlapping.
 */
export const cutRuns = (text: string, from: number, to: number, ranges: readonly TextRange[]): TextRun[] => {
  const runs: TextRun[] = [];
  const limit = Math.min(to, text.length);
  let at = from;
  for (const range of ranges) {
    if (range.end <= at) continue;
    if (range.start >= limit) break;
    const start = Math.max(range.start, at);
    const end = Math.min(range.end, limit);
    if (start > at) runs.push({ text: text.slice(at, start), isMarked: false });
    runs.push({ text: text.slice(start, end), isMarked: true });
    at = end;
  }
  if (at < limit) runs.push({ text: text.slice(at, limit), isMarked: false });
  return runs;
};
