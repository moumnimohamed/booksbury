import type { Chapter } from '../types/audiobook';

/**
 * Chapter extraction from a YouTube description.
 *
 * Supported line shapes include:
 *   00:00 Introduction
 *   1:05:32 - Chapter 4
 *   [05:32] Chapter 1          (05:32) Chapter 1
 *   Chapter 1 - 05:32          Chapter 1 ......... 05:32
 *   1. 05:32 Chapter 1         • 05:32 – Chapter 1
 *   00:00 - 05:32 Introduction (time ranges, the first value is the start)
 *
 * This file has no runtime imports so it can be unit tested with plain Node.
 */

export const FULL_BOOK_TITLE = 'Full audiobook';
const INTRO_TITLE = 'Introduction';
/** A first timestamp this close to zero is treated as the start of the book. */
const START_SNAP_SEC = 5;

// h:mm:ss or m:ss (minutes may exceed 59 when there is no hour part).
const TIMESTAMP = /(^|[^\d:])(?:(\d{1,2}):([0-5]\d):([0-5]\d)|(\d{1,3}):([0-5]\d))(?![\d:])/;
const TIMESTAMP_GLOBAL = new RegExp(TIMESTAMP.source, 'g');
const EDGE_NOISE = /^[\s\-–—:|•*·>~.,)\]}([{#_=]+|[\s\-–—:|•*·>~.,(\[{#_=]+$/g;
const LIST_MARKER = /^\s*(?:\d{1,3}\s*[.)\]:-]?|[-–—•*·>#]+)?\s*$/;

type Candidate = { startSec: number; title: string };

const toSeconds = (match: RegExpExecArray): number => {
  const [, , hours, hMinutes, hSeconds, minutes, seconds] = match;
  if (hours !== undefined) {
    return Number(hours) * 3600 + Number(hMinutes) * 60 + Number(hSeconds);
  }
  return Number(minutes) * 60 + Number(seconds);
};

const cleanTitle = (raw: string): string => {
  let title = raw.replace(TIMESTAMP_GLOBAL, '$1 ');
  let previous = '';
  while (previous !== title) {
    previous = title;
    title = title.replace(EDGE_NOISE, '');
  }
  // Brackets that only wrapped a timestamp are left empty: remove them.
  return title.replace(/[([{]\s*[)\]}]/g, ' ').replace(/\s{2,}/g, ' ').trim();
};

const parseLine = (line: string): Candidate | null => {
  const match = TIMESTAMP.exec(line);
  if (!match) return null;

  const tokenStart = match.index + match[1].length;
  const tokenEnd = match.index + match[0].length;
  const before = line.slice(0, tokenStart);
  const after = line.slice(tokenEnd);

  const beforeTitle = LIST_MARKER.test(before.replace(/[([{]\s*$/, '')) ? '' : cleanTitle(before);
  const afterTitle = cleanTitle(after);
  const title = [beforeTitle, afterTitle].filter((part) => part.length > 0).join(' ');

  return { startSec: toSeconds(match), title };
};

const buildChapters = (candidates: Candidate[], totalDurationSec: number): Chapter[] => {
  return candidates.map((candidate, index) => {
    const next = candidates[index + 1];
    const endSec = next ? next.startSec : Math.max(totalDurationSec, candidate.startSec);
    return {
      id: `ch_${index}_${candidate.startSec}`,
      index,
      title: candidate.title.length > 0 ? candidate.title : `Chapter ${index + 1}`,
      startSec: candidate.startSec,
      endSec,
      durationSec: endSec - candidate.startSec,
    };
  });
};

export const singleChapter = (totalDurationSec: number, title = FULL_BOOK_TITLE): Chapter[] => {
  return buildChapters([{ startSec: 0, title }], Math.max(0, totalDurationSec));
};

/**
 * Turns the timestamps of a description into chapters. Falls back to a single
 * chapter covering the whole book when fewer than two usable timestamps exist.
 *
 * @param totalDurationSec Total length in seconds, or `0` when unknown.
 */
export const parseChapters = (description: string, totalDurationSec: number): Chapter[] => {
  const duration = Number.isFinite(totalDurationSec) && totalDurationSec > 0 ? totalDurationSec : 0;
  const candidates: Candidate[] = [];

  for (const line of description.split(/\r?\n/)) {
    const candidate = parseLine(line);
    if (!candidate) continue;
    if (duration > 0 && candidate.startSec >= duration) continue;
    const last = candidates[candidates.length - 1];
    // Timestamps must strictly increase. Anything else is not a chapter list.
    if (last && candidate.startSec <= last.startSec) continue;
    candidates.push(candidate);
  }

  if (candidates.length < 2) return singleChapter(duration);

  if (candidates[0].startSec <= START_SNAP_SEC) {
    candidates[0] = { ...candidates[0], startSec: 0 };
  } else {
    candidates.unshift({ startSec: 0, title: INTRO_TITLE });
  }

  return buildChapters(candidates, duration);
};

/** Recomputes end times once the real duration is known (or has changed). */
export const applyDuration = (chapters: Chapter[], totalDurationSec: number): Chapter[] => {
  if (!(totalDurationSec > 0)) return chapters;
  const kept = chapters.filter((chapter) => chapter.startSec < totalDurationSec);
  const source = kept.length > 0 ? kept : chapters.slice(0, 1);
  return buildChapters(
    source.map(({ startSec, title }) => ({ startSec, title })),
    totalDurationSec,
  );
};

/** Index of the chapter playing at `positionSec`. */
export const findChapterIndex = (chapters: readonly Chapter[], positionSec: number): number => {
  let low = 0;
  let high = chapters.length - 1;
  let found = 0;
  while (low <= high) {
    const middle = (low + high) >> 1;
    if (chapters[middle].startSec <= positionSec) {
      found = middle;
      low = middle + 1;
    } else {
      high = middle - 1;
    }
  }
  return found;
};
