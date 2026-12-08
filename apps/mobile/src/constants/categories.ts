import type { ParseKeys } from 'i18next';

import type { AppLanguage } from '@/utils/appLanguage';

import { ARABIC_GENRES } from './genres/arabicGenres.ts';
import { FRENCH_GENRES } from './genres/frenchGenres.ts';

export type Genre = {
  key: string;
  /** Words searched inside the public-domain channels (src/constants/openChannels.ts), when no titles are listed. */
  query?: string;
  /**
   * For a genre of famous books: each title is searched on all of YouTube and
   * its first full recording is kept, in this order. `query` is then unused.
   */
  famousTitles?: readonly string[];
  /**
   * For a genre of chosen public-domain books: each title is searched in the
   * public-domain channels and its first result is kept, in this order.
   * `query` is then unused.
   */
  openTitles?: readonly string[];
};

/**
 * The English shelves, from the public-domain channels (which only read in
 * English). The Arabic and French shelves are in genres/.
 */
const ENGLISH_GENRES: readonly Genre[] = [
  { key: 'drama', query: 'drama' },
  { key: 'historical', query: 'historical' },
  { key: 'fantasy', query: 'fantasy' },
  { key: 'novel', query: 'novel' },
  { key: 'tragedy', query: 'tragedy' },
  { key: 'detective', query: 'detective' },
  { key: 'romance', query: 'romance' },
  { key: 'horror', query: 'horror' },
  { key: 'scifi', query: 'science fiction' },
  { key: 'children', query: 'children' },
  { key: 'philosophy', query: 'philosophy' },
  {
    key: 'autobiography',
    // Famous life stories in the public domain, from the open channels.
    openTitles: [
      'Autobiography of Benjamin Franklin',
      'Narrative of the Life of Frederick Douglass',
      'The Story of My Life Helen Keller',
      'Up From Slavery Booker T. Washington',
      "Mark Twain's Autobiography",
      'Autobiography of a Yogi',
      'Confessions of Saint Augustine',
    ],
  },
  {
    // Arab authors read in English: the books read in Arabic are the Arabic shelves.
    key: 'arabic',
    openTitles: [
      'Kahlil Gibran The Prophet',
      'The Travels of Ibn Batuta',
      'Ibn Tufail The Improvement of Human Reason',
      'The Arabian Nights Entertainments Andrew Lang',
      'Kahlil Gibran The Madman',
    ],
  },
];

const GENRES_BY_LANGUAGE: Record<AppLanguage, readonly Genre[]> = { en: ENGLISH_GENRES, fr: FRENCH_GENRES, ar: ARABIC_GENRES };

/** Genres shown on Home when none were picked during onboarding. */
const DEFAULT_GENRE_KEYS: Record<AppLanguage, readonly string[]> = {
  en: ['drama', 'detective', 'fantasy'],
  fr: ['novel', 'detective', 'children'],
  ar: ['novel', 'palestine', 'heritage'],
};

/** Books suggested per genre on Home, each with a cover painted in advance. */
export const SUGGESTIONS_PER_GENRE = 5;

/** The shelves of a language: every book on them is read in that language. */
export const genresFor = (language: AppLanguage): readonly Genre[] => GENRES_BY_LANGUAGE[language];

export const genreByKey = (key: string, language: AppLanguage): Genre | undefined => genresFor(language).find((genre) => genre.key === key);

/** The text key of a genre's name (src/i18n/locales/<language>/genres.ts). tests/categories.test.mjs checks every genre has one. */
export const genreLabelKey = (key: string): ParseKeys => `genres.${key}` as ParseKeys;

/** The picked genres that exist in a language, in the order of its shelves. A genre picked in another language is dropped. */
export const genreKeysIn = (keys: readonly string[], language: AppLanguage): string[] =>
  genresFor(language)
    .map((genre) => genre.key)
    .filter((key) => keys.includes(key));

/** The shelves of Home: the favourite genres this language has, or its defaults when none is left. */
export const shelfGenreKeys = (favorites: readonly string[], language: AppLanguage): string[] => {
  const kept = genreKeysIn(favorites, language);
  return kept.length > 0 ? kept : [...DEFAULT_GENRE_KEYS[language]];
};
