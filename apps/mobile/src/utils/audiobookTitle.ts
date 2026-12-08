/**
 * Book title and author read from the title of an audiobook video, like
 * "Moby Dick by Herman MELVILLE read by Stewart Wills | Full Audio Book" or
 * "THE TIME MACHINE - H.G. Wells (FULL AudioBook) | Greatest AudioBooks".
 */
export type BookTitle = { title: string; author: string };

export type TitlePart = { index: number; total: number | null };

const SEPARATOR = ' | ';

const EMOJI = /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{FE0F}\u{200D}\u{20E3}]/gu;
const HASHTAG = /#[\p{L}\p{N}_]+/gu;
const BRACKETED = /\([^)]*\)|\[[^\]]*\]|【[^】]*】/g;
/** Upload versions such as "V2" at the end of Greatest AudioBooks titles. */
const UPLOAD_VERSION = /\bV\d{1,2}\b/g;
const READ_BY = /\s*\bread by\b.*$/i;

/** "(1 of 2)", "P1of2", "Part 1/3", "PART 1", "P1". The first that matches gives the part. */
const PART_PATTERNS = [/\((\d+)\s+of\s+(\d+)\)/gi, /\bP(\d+)\s*of\s*(\d+)\b/gi, /\bpart\s*(\d+)(?:\s*(?:\/|of)\s*(\d+))?/gi, /\bP(\d+)\b/g];

/** Longest phrases first, so "Full Audio Book" goes before "Audio Book" leaves "Full" behind. */
const NOISE_PHRASES = [
  /\bgreatest\s*audio\s*books?\b/gi,
  /\bfull\s+audio\s*books?\b/gi,
  /\baudio\s*books?\b/gi,
  /\blibrivox(?:\s+recording)?\b/gi,
  /\bunabridged\b/gi,
];

const NOISE_SEGMENT = /^(?:full|complete|full version|version \d+|\d+)$/i;

/** Words that never appear in a person's name, but often in the genre tags after the title. */
const NOT_NAME_WORDS = new Set([
  'adventure',
  'adventures',
  'american',
  'ancient',
  'audio',
  'autobiography',
  'biography',
  'book',
  'books',
  'chapter',
  'children',
  'classic',
  'classics',
  'collection',
  'comedy',
  'detective',
  'drama',
  'dramatic',
  'edition',
  'english',
  'fantasy',
  'fiction',
  'greek',
  'historical',
  'history',
  'horror',
  'independence',
  'kids',
  'literature',
  'monologue',
  'mystery',
  'novel',
  'novels',
  'original',
  'part',
  'philosophers',
  'philosophy',
  'poems',
  'poem',
  'poetry',
  'poets',
  'reading',
  'religion',
  'revolution',
  'romance',
  'science',
  'series',
  'sonnet',
  'spirituality',
  'stories',
  'story',
  'tales',
  'theater',
  'theatre',
  'tragedy',
  'translation',
  'version',
  'volume',
  'war',
]);

const NAME_PARTICLES = new Set(['de', 'da', 'di', 'du', 'van', 'von', 'der', 'den', 'la', 'le', 'y', 'al', 'el', 'bin', 'ibn']);

const SMALL_WORDS = new Set(['a', 'an', 'and', 'as', 'at', 'but', 'by', 'for', 'from', 'in', 'into', 'nor', 'of', 'on', 'or', 'the', 'to', 'with']);

/** "II", "IV", "XII": kept in capitals. */
const ROMAN_NUMERAL = /^(?:XC|XL|L?X{0,3})(?:IX|IV|V?I{0,3})$/;
/** "H.", "H.G.", "J.R.R.". */
const INITIALS = /^(?:\p{Lu}\.)+$/u;

const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const tidy = (text: string): string =>
  text
    .replace(/\s+/g, ' ')
    .replace(/\s+([,;:])/g, '$1')
    .replace(/^[\s,:;|\-–—~]+|[\s,:;|\-–—~]+$/g, '')
    .trim();

const bareWord = (word: string): string => word.toLowerCase().replace(/[^\p{L}-]/gu, '');

const isAllCaps = (word: string): boolean => /\p{Lu}/u.test(word) && !/\p{Ll}/u.test(word);

const capitalise = (word: string): string =>
  word
    .toLowerCase()
    .split('-')
    .map((piece) => piece.replace(/\p{L}/u, (letter) => letter.toUpperCase()))
    .join('-');

/** The part of a multi-part upload ("Part 1/2"), or `null` for a whole book. */
export const findTitlePart = (rawTitle: string): TitlePart | null => {
  for (const pattern of PART_PATTERNS) {
    const match = new RegExp(pattern.source, pattern.flags.replace('g', '')).exec(rawTitle);
    if (match) return { index: Number(match[1]), total: match[2] ? Number(match[2]) : null };
  }
  return null;
};

/**
 * Words in capitals become Title Case. A short one alone ("USA") stays, so
 * does a Roman numeral ("Vol. II").
 */
const fixTitleCase = (title: string): string => {
  const words = title.split(' ');
  const isCaps = words.map((word) => isAllCaps(word) && !INITIALS.test(word));
  return words
    .map((word, index) => {
      if (!isCaps[index] || ROMAN_NUMERAL.test(word)) return word;
      const letters = word.replace(/[^\p{L}]/gu, '');
      const isInCapsRun = !!isCaps[index - 1] || !!isCaps[index + 1];
      if (letters.length < 4 && !isInCapsRun) return word;
      const isFirst = index === 0 || /[:.!?]$/.test(words[index - 1]);
      if (!isFirst && SMALL_WORDS.has(letters.toLowerCase())) return word.toLowerCase();
      return capitalise(word);
    })
    .join(' ');
};

/** "Ernest BRAMAH" becomes "Ernest Bramah". Initials stay as they are. */
const fixNameCase = (name: string): string =>
  name
    .split(' ')
    .map((word) => (isAllCaps(word) && !INITIALS.test(word) && word.replace(/[^\p{L}]/gu, '').length > 1 ? capitalise(word) : word))
    .join(' ');

/** After "by": a few words, no digits, no genre words. */
const looksLikeAuthor = (text: string): boolean => {
  const words = text.split(' ');
  return words.length <= 6 && !/\d/.test(text) && /^[^\p{Ll}]/u.test(text) && !words.some((word) => NOT_NAME_WORDS.has(bareWord(word)));
};

/** Without "by": two to five capitalised words or initials, like "Sir Arthur Conan Doyle" or "H.G. Wells". */
const looksLikeName = (text: string): boolean => {
  const words = text.split(' ');
  if (words.length < 2 || words.length > 5 || /\d/.test(text)) return false;
  return words.every((word) => INITIALS.test(word) || NAME_PARTICLES.has(word) || (/^\p{Lu}[\p{L}'’.-]*$/u.test(word) && !NOT_NAME_WORDS.has(bareWord(word))));
};

const splitByAuthor = (text: string): BookTitle | null => {
  // Greedy, so the split happens at the last "by": "Stand by Me by Stephen King".
  const match = /^(.+)\s(?:by|BY)\s+(.+)$/.exec(text);
  if (match) {
    const author = tidy(match[2]);
    return looksLikeAuthor(author) ? { title: tidy(match[1]), author } : null;
  }
  // A hyphen without spaces before a full name: "The Hound of the Baskervilles-Sir Arthur Conan Doyle".
  const glued = /^(.*\p{Ll})-(\p{Lu}.*)$/u.exec(text);
  if (glued && glued[2].split(' ').length >= 3 && looksLikeName(glued[2])) return { title: tidy(glued[1]), author: glued[2] };
  return null;
};

const authorFromSegment = (segment: string): string | null => {
  const byMatch = /(?:^|\s)(?:by|BY)\s+(.+)$/.exec(segment);
  if (byMatch) return looksLikeAuthor(tidy(byMatch[1])) ? tidy(byMatch[1]) : null;
  return looksLikeName(segment) ? segment : null;
};

/**
 * Book title and author from the title of an audiobook video. Narrators,
 * "Full Audiobook", the channel name, bracketed notes, emoji and hashtags are
 * dropped. A title in capitals becomes Title Case. A part of a multi-part
 * upload is kept at the end ("War and Peace, Part 1 of 3"). The author is ''
 * when the title does not name one: the channel is not the author.
 */
export const cleanAudiobookTitle = (rawTitle: string, channelName?: string): BookTitle => {
  const part = findTitlePart(rawTitle);
  let text = rawTitle.replace(EMOJI, ' ').replace(HASHTAG, ' ');
  PART_PATTERNS.forEach((pattern) => {
    text = text.replace(pattern, ' ');
  });
  text = text.replace(BRACKETED, ' ').replace(UPLOAD_VERSION, ' ');
  if (channelName?.trim()) {
    const words = channelName.replace(EMOJI, ' ').trim().split(/\s+/).map(escapeRegExp);
    text = text.replace(new RegExp(words.join('\\s*'), 'gi'), SEPARATOR);
  }
  NOISE_PHRASES.forEach((phrase) => {
    text = text.replace(phrase, SEPARATOR);
  });

  const segments = text
    .split(/\s*[|｜•~]\s*|\s+[-–—]+\s*|\s*[-–—]+\s+/)
    .map((segment) => tidy(segment.replace(READ_BY, '')))
    .filter((segment) => /\p{L}/u.test(segment) && !NOISE_SEGMENT.test(segment));

  const [first, ...rest] = segments;
  if (!first) return { title: tidy(rawTitle) || rawTitle, author: '' };

  const split = splitByAuthor(first);
  let title = split?.title ?? first;
  let author = split?.author ?? '';
  if (!author) {
    for (const segment of rest) {
      const found = authorFromSegment(segment);
      if (found) {
        author = found;
        break;
      }
    }
  }

  title = fixTitleCase(title);
  if (part) title = part.total ? `${title}, Part ${part.index} of ${part.total}` : `${title}, Part ${part.index}`;
  author = fixNameCase(author);
  return { title: title || tidy(rawTitle) || rawTitle, author };
};

/** Words of a video about a book rather than the book itself: a summary, an analysis, a review. */
const NOT_THE_BOOK =
  /تلخيص|ملخص|تحليل|مراجعة|قراءة في|\bsummary\b|\banalysis\b|\breview\b|résumé|\banalyse\b|\bcritique\b|\bextrait\b|fiche de lecture|bande[- ]annonce/i;

/** `false` for a summary, an analysis or a review of a book, which a famous-books shelf skips. */
export const isFullRecording = (rawTitle: string): boolean => !NOT_THE_BOOK.test(rawTitle);
