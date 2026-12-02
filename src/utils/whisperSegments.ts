import type { TranscriptSegment } from '../types/youtube';

/** A segment as whisper.rn returns it. `t0` and `t1` count 10 ms ticks from the start of the window. */
export type WhisperSegment = { t0: number; t1: number; text: string };

/** A covered stretch of audio, `[startSec, endSec]`. */
export type Range = [number, number];

export type AudioWindow = { startSec: number; durationSec: number };

/** whisper.cpp timestamps are in centiseconds. */
export const WHISPER_TICK_SEC = 0.01;

/** Ranges closer than this are merged, so rounding never leaves tiny gaps. */
const RANGE_JOIN_SEC = 0.5;

/** Lines Whisper invents on silence or music, like "[BLANK_AUDIO]", "(music)" or "♪". */
const NOISE = /^(\[[^\]]*\]|\([^)]*\)|[♪♫\s.]*)$/;

/** Turns whisper segments of a window into transcript segments on the book's timeline. */
export const toTranscriptSegments = (segments: WhisperSegment[], offsetSec: number): TranscriptSegment[] => {
  const result: TranscriptSegment[] = [];
  for (const segment of segments) {
    const text = segment.text.replace(/\s+/g, ' ').trim();
    if (text.length === 0 || NOISE.test(text)) continue;
    const startSec = offsetSec + Math.max(0, segment.t0) * WHISPER_TICK_SEC;
    const endSec = offsetSec + Math.max(segment.t0, segment.t1) * WHISPER_TICK_SEC;
    result.push({ startSec: round(startSec), durationSec: round(endSec - startSec), text });
  }
  return result;
};

/** Adds the segments of a new window to the ones already known, in time order. */
export const mergeSegments = (existing: TranscriptSegment[], incoming: TranscriptSegment[]): TranscriptSegment[] => {
  const seen = new Set(existing.map((segment) => segment.startSec));
  const fresh = incoming.filter((segment) => !seen.has(segment.startSec));
  return [...existing, ...fresh].sort((a, b) => a.startSec - b.startSec);
};

/** Adds a range and merges overlapping or touching ones. */
export const addRange = (ranges: Range[], range: Range): Range[] => {
  const all = [...ranges, range].filter(([start, end]) => end > start).sort((a, b) => a[0] - b[0]);
  const merged: Range[] = [];
  for (const [start, end] of all) {
    const last = merged[merged.length - 1];
    if (last && start <= last[1] + RANGE_JOIN_SEC) {
      last[1] = Math.max(last[1], end);
    } else {
      merged.push([start, end]);
    }
  }
  return merged;
};

/** Total seconds covered by the ranges. */
export const coveredSec = (ranges: Range[]): number => {
  return ranges.reduce((total, [start, end]) => total + (end - start), 0);
};

/**
 * The next stretch of audio to transcribe: the first uncovered window at or
 * after `fromSec` (where the listener is), then wrapping to the beginning.
 * Returns `null` once everything up to `totalSec` is covered.
 */
export const nextWindow = (ranges: Range[], fromSec: number, totalSec: number, windowSec: number): AudioWindow | null => {
  if (totalSec <= 0 || windowSec <= 0) return null;
  const sorted = addRange(ranges, [0, 0]);
  const start = Math.min(Math.max(0, fromSec), totalSec);
  return gapFrom(sorted, start, totalSec, windowSec) ?? gapFrom(sorted, 0, totalSec, windowSec);
};

const gapFrom = (ranges: Range[], fromSec: number, totalSec: number, windowSec: number): AudioWindow | null => {
  let position = fromSec;
  for (const [start, end] of ranges) {
    if (end <= position) continue;
    if (start <= position) {
      position = end;
      continue;
    }
    // `position` is in a gap that ends where this range starts.
    return { startSec: position, durationSec: Math.min(windowSec, start - position) };
  }
  if (totalSec - position <= RANGE_JOIN_SEC) return null;
  return { startSec: position, durationSec: Math.min(windowSec, totalSec - position) };
};

const round = (value: number): number => Math.round(value * 100) / 100;
