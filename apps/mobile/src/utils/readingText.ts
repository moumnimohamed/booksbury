/** One sentence read aloud as one clip. `paragraph` is the index of the paragraph it belongs to. */
export type Sentence = { text: string; paragraph: number };

/** A chapter cut for reading aloud: its sentences in order, and which sentences each paragraph holds. */
export type ReadingText = {
  sentences: Sentence[];
  /** Index of the first and last sentence of each paragraph. */
  paragraphs: { first: number; last: number }[];
};

/**
 * Longer sentences are cut into smaller pieces: the voice engine takes about
 * as long as the clip lasts to make it, so a very long clip delays the start
 * and the highlight would stay on one block for too long.
 */
export const MAX_SENTENCE_CHARS = 280;

/** Words that end with a dot without ending the sentence ("Mr. Smith", "M. Dupont"). */
const ABBREVIATIONS = new Set([
  'mr',
  'mrs',
  'ms',
  'dr',
  'st',
  'jr',
  'sr',
  'prof',
  'vs',
  'etc',
  'e.g',
  'i.e',
  'no',
  'p',
  'pp',
  'm',
  'mm',
  'mme',
  'mlle',
  'cf',
  'ch',
  'chap',
  'vol',
]);

/** Sentence-ending marks, with closing quotes or brackets that follow them, before a space or the end. */
const SENTENCE_END = /[.!?…؟。]+["'»”’)\]]*(?=\s|$)/g;

/** Where a too-long sentence is best cut: after a comma, a semicolon, a colon or a dash (Latin and Arabic marks). */
const SOFT_BREAK = /[,;:،؛—–]\s/g;

const isAbbreviation = (text: string, dotIndex: number): boolean => {
  if (text[dotIndex] !== '.') return false;
  const before = text.slice(0, dotIndex);
  const word = /([\p{L}.]+)$/u.exec(before)?.[1] ?? '';
  if (!word) return false;
  // A single capital letter is an initial ("J. R. R. Tolkien").
  if (/^\p{Lu}$/u.test(word)) return true;
  return ABBREVIATIONS.has(word.toLowerCase());
};

/** Cuts text that is too long at a comma or a space, never inside a word. */
const cutLong = (sentence: string): string[] => {
  const pieces: string[] = [];
  let rest = sentence;
  while (rest.length > MAX_SENTENCE_CHARS) {
    const window = rest.slice(0, MAX_SENTENCE_CHARS + 1);
    let cut = -1;
    for (const match of window.matchAll(SOFT_BREAK)) {
      // Pieces that are too short sound choppy, so only breaks past a third count.
      if (match.index > MAX_SENTENCE_CHARS / 3) cut = match.index + 1;
    }
    if (cut === -1) cut = window.lastIndexOf(' ');
    if (cut <= 0) cut = MAX_SENTENCE_CHARS;
    pieces.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) pieces.push(rest);
  return pieces;
};

/** The sentences of one paragraph, in order. */
export const splitSentences = (paragraph: string): string[] => {
  const text = paragraph.replace(/\s+/g, ' ').trim();
  if (!text) return [];
  const sentences: string[] = [];
  let start = 0;
  for (const match of text.matchAll(SENTENCE_END)) {
    const end = match.index + match[0].length;
    if (isAbbreviation(text, match.index)) continue;
    const sentence = text.slice(start, end).trim();
    if (sentence) sentences.push(sentence);
    start = end;
  }
  const tail = text.slice(start).trim();
  if (tail) sentences.push(tail);
  return sentences.flatMap(cutLong);
};

/**
 * The paragraphs of a text. Paragraphs are separated by blank lines. Text
 * without any blank line (some plain-text files) uses one paragraph per line.
 * Lines inside a paragraph are joined: plain-text books often wrap lines at
 * about 70 characters.
 */
export const splitParagraphs = (text: string): string[] => {
  const normalized = text.replace(/\r\n?/g, '\n').trim();
  if (!normalized) return [];
  const separator = /\n[ \t]*\n/.test(normalized) ? /\n[ \t]*\n+/ : /\n+/;
  return normalized
    .split(separator)
    .map((paragraph) => paragraph.replace(/\s+/g, ' ').trim())
    .filter((paragraph) => paragraph.length > 0);
};

/** Cuts a chapter into paragraphs and sentences, ready to be read aloud and highlighted. */
export const toReadingText = (text: string): ReadingText => {
  const sentences: Sentence[] = [];
  const paragraphs: ReadingText['paragraphs'] = [];
  for (const paragraph of splitParagraphs(text)) {
    const pieces = splitSentences(paragraph);
    if (pieces.length === 0) continue;
    const index = paragraphs.length;
    const first = sentences.length;
    pieces.forEach((piece) => sentences.push({ text: piece, paragraph: index }));
    paragraphs.push({ first, last: sentences.length - 1 });
  }
  return { sentences, paragraphs };
};

/**
 * Whether a sentence has anything to say. A line of only punctuation or
 * symbols ("* * *", "---") makes the voice engine produce silence or an error,
 * so it is skipped when reading.
 */
export const isSpeakable = (sentence: string): boolean => /[\p{L}\p{N}]/u.test(sentence);
