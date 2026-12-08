/** A chapter found in an imported text. `title` is `null` when the text did not name it. */
export type ParsedChapter = { title: string | null; text: string };

/** A text book read from a file or pasted, before it gets an id. */
export type ParsedTextBook = {
  title: string;
  author: string;
  /** Language code from the file ("en", "fr-FR"), when the file says it. */
  language: string | null;
  chapters: ParsedChapter[];
};

/**
 * Without chapter headings, a long text is cut into parts of about this many
 * characters (roughly 15 minutes of listening), at a paragraph break.
 */
export const PART_TARGET_CHARS = 12000;

/** A short text before the first heading (a title page, a dedication) is dropped instead of becoming a chapter. */
const MIN_PREAMBLE_CHARS = 400;

/** A heading line is short. A longer line starting with "Chapter" is a sentence. */
const MAX_HEADING_CHARS = 80;

/**
 * Lines that start a chapter in English, French and Arabic books, alone on
 * their line: "Chapter 3", "CHAPITRE II", "Part One", "الفصل الأول",
 * "Prologue". JavaScript's `\b` does not work with Arabic letters, so the end
 * of the word is a lookahead on a space, a punctuation mark or the line end.
 */
const HEADING =
  /^(?:chapter|chapitre|part|partie|book|livre|prologue|epilogue|épilogue|introduction|préface|preface|الفصل|الباب|الجزء|المقدمة|مقدمة|الخاتمة|خاتمة)(?=$|[\s.:\-–—\d])/iu;

/** A line that is only a roman or arabic number ("IV", "12.") also starts a chapter in many books. */
const NUMBER_HEADING = /^(?:[IVXLC]+|\d{1,3})\.?$/;

/** Cleans text from a file: byte order mark, Windows line ends, odd spaces, runs of blank lines. */
export const normalizeText = (raw: string): string =>
  raw
    .replace(/^﻿/, '')
    .replace(/\r\n?/g, '\n')
    .replace(/[\t  -  　]/g, ' ')
    .replace(/[ ]+\n/g, '\n')
    .replace(/\n[ ]+/g, '\n')
    .replace(/[ ]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

const isHeading = (line: string): boolean => {
  const trimmed = line.trim();
  if (!trimmed || trimmed.length > MAX_HEADING_CHARS) return false;
  return HEADING.test(trimmed) || NUMBER_HEADING.test(trimmed);
};

/** Cuts a text without headings into parts of about `PART_TARGET_CHARS`, at paragraph breaks. */
export const splitIntoParts = (text: string, targetChars = PART_TARGET_CHARS): ParsedChapter[] => {
  const paragraphs = text.split(/\n\s*\n/);
  const parts: ParsedChapter[] = [];
  let current: string[] = [];
  let length = 0;
  for (const paragraph of paragraphs) {
    current.push(paragraph);
    length += paragraph.length;
    if (length >= targetChars) {
      parts.push({ title: null, text: current.join('\n\n').trim() });
      current = [];
      length = 0;
    }
  }
  const rest = current.join('\n\n').trim();
  if (rest) parts.push({ title: null, text: rest });
  return parts.filter((part) => part.text.length > 0);
};

/**
 * Finds the chapters of a plain text by its heading lines. A text with fewer
 * than two headings is cut into parts of similar length instead.
 */
export const splitChapters = (raw: string): ParsedChapter[] => {
  const text = normalizeText(raw);
  if (!text) return [];
  const lines = text.split('\n');
  // A heading starts a block: it is the first line or follows a blank line.
  const headingLines = lines.flatMap((line, index) => (isHeading(line) && (index === 0 || lines[index - 1].trim() === '') ? [index] : []));
  if (headingLines.length < 2) return splitIntoParts(text);

  const chapters: ParsedChapter[] = [];
  const preamble = lines.slice(0, headingLines[0]).join('\n').trim();
  if (preamble.length >= MIN_PREAMBLE_CHARS) chapters.push({ title: null, text: preamble });

  headingLines.forEach((lineIndex, position) => {
    const end = headingLines[position + 1] ?? lines.length;
    let title = lines[lineIndex].trim();
    let bodyStart = lineIndex + 1;
    // "CHAPTER I" followed by a short title line ("The Beginning") makes one title.
    const next = lines[bodyStart]?.trim() ?? '';
    if (next && next.length <= MAX_HEADING_CHARS && !/[.!?…؟]$/.test(next) && lines[bodyStart + 1]?.trim() === '') {
      title = `${title}: ${next}`.replace(/[.:]\s*:\s*/, ': ');
      bodyStart += 1;
    }
    const body = lines.slice(bodyStart, end).join('\n').trim();
    if (body) chapters.push({ title, text: body });
  });
  return chapters;
};

/** A pasted or plain-text book. The title is the first line when none is given. */
export const parsePlainText = (raw: string, title: string, author = ''): ParsedTextBook => ({
  title: title.trim() || (normalizeText(raw).split('\n')[0] ?? '').slice(0, MAX_HEADING_CHARS).trim(),
  author: author.trim(),
  language: null,
  chapters: splitChapters(raw),
});
