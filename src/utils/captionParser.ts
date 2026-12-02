import type { TranscriptSegment } from '../types/youtube';

/**
 * Parses the caption files YouTube serves. Depending on the client that
 * produced the caption URL, the same request answers with one of:
 *  - json3: `{ events: [{ tStartMs, dDurationMs, segs: [{ utf8 }] }] }`
 *  - timedtext format 3: `<p t="1360" d="1680">text or <s>words</s></p>` (milliseconds)
 *  - legacy transcript: `<text start="1.36" dur="1.68">text</text>` (seconds)
 */

type Json3Event = {
  tStartMs?: number;
  dDurationMs?: number;
  segs?: { utf8?: string }[];
};

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

const decodeEntities = (value: string): string => {
  return value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity: string) => {
    if (entity[0] === '#') {
      const code = entity[1] === 'x' || entity[1] === 'X' ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    return ENTITIES[entity.toLowerCase()] ?? match;
  });
};

const clean = (text: string): string => text.replace(/\s+/g, ' ').trim();

const fromJson3 = (raw: string): TranscriptSegment[] => {
  const data = JSON.parse(raw) as { events?: Json3Event[] };
  const segments: TranscriptSegment[] = [];
  for (const event of data.events ?? []) {
    const text = clean((event.segs ?? []).map((seg) => seg.utf8 ?? '').join(''));
    if (text.length === 0) continue;
    segments.push({
      startSec: (event.tStartMs ?? 0) / 1000,
      durationSec: (event.dDurationMs ?? 0) / 1000,
      text,
    });
  }
  return segments;
};

const fromXml = (raw: string): TranscriptSegment[] => {
  const segments: TranscriptSegment[] = [];
  const pattern = /<(p|text)\b([^>]*)>([\s\S]*?)<\/\1>/g;
  for (const [, tag, attributes, body] of raw.matchAll(pattern)) {
    const attribute = (name: string): number => {
      const found = new RegExp(`\\b${name}="([\\d.]+)"`).exec(attributes);
      return found ? Number(found[1]) : 0;
    };
    // <p> uses milliseconds, <text> uses seconds.
    const scale = tag === 'p' ? 1000 : 1;
    const text = clean(decodeEntities(body.replace(/<[^>]+>/g, '')));
    if (text.length === 0) continue;
    segments.push({
      startSec: attribute(tag === 'p' ? 't' : 'start') / scale,
      durationSec: attribute(tag === 'p' ? 'd' : 'dur') / scale,
      text,
    });
  }
  return segments;
};

export const parseCaptions = (raw: string): TranscriptSegment[] => {
  const trimmed = raw.trimStart();
  if (trimmed.length === 0) return [];
  return trimmed.startsWith('{') ? fromJson3(trimmed) : fromXml(trimmed);
};

export type TranscriptParagraph = { startSec: number; text: string };

/** A block of consecutive segments, by index: `first` and `last` are inclusive. */
export type SegmentBlock = { startSec: number; first: number; last: number };

/** Splits segments into blocks of about `blockSec` seconds. */
export const chunkSegments = (segments: TranscriptSegment[], blockSec: number): SegmentBlock[] => {
  const blocks: SegmentBlock[] = [];
  segments.forEach((segment, index) => {
    const current = blocks[blocks.length - 1];
    if (!current || segment.startSec - current.startSec >= blockSec) {
      blocks.push({ startSec: segment.startSec, first: index, last: index });
    } else {
      current.last = index;
    }
  });
  return blocks;
};

/** Groups caption lines into paragraphs of about `paragraphSec` seconds. */
export const groupParagraphs = (segments: TranscriptSegment[], paragraphSec = 60): TranscriptParagraph[] => {
  return chunkSegments(segments, paragraphSec).map((block) => ({
    startSec: block.startSec,
    text: segments
      .slice(block.first, block.last + 1)
      .map((segment) => segment.text)
      .join(' '),
  }));
};

/**
 * Index of the segment being spoken at `positionSec`: the last one that has
 * started. `-1` before the first segment. Segments are sorted by start time.
 */
export const findSegmentIndex = (segments: TranscriptSegment[], positionSec: number): number => {
  let low = 0;
  let high = segments.length - 1;
  let found = -1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    if (segments[middle].startSec <= positionSec) {
      found = middle;
      low = middle + 1;
    } else {
      high = middle - 1;
    }
  }
  return found;
};

/** The transcript as plain text, one paragraph per minute. */
export const transcriptToText = (segments: TranscriptSegment[]): string => {
  return groupParagraphs(segments)
    .map((paragraph) => paragraph.text)
    .join('\n\n');
};
