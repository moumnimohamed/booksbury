export type Genre = {
  key: string;
  /** Chip label. The first six come from the Figma onboarding. */
  label: string;
  /** Query sent to the YouTube search endpoint. */
  query: string;
};

export const GENRES: readonly Genre[] = [
  { key: 'drama', label: 'Drama', query: 'drama novel full audiobook' },
  { key: 'historical', label: 'Historical', query: 'historical fiction full audiobook' },
  { key: 'fantasy', label: 'Fantasy', query: 'fantasy full audiobook' },
  { key: 'novel', label: 'Novel', query: 'classic novel full audiobook' },
  { key: 'tragedy', label: 'Tragedy', query: 'tragedy full audiobook' },
  { key: 'detective', label: 'Detective', query: 'detective mystery full audiobook' },
  { key: 'romance', label: 'Romance', query: 'romance full audiobook' },
  { key: 'horror', label: 'Horror', query: 'horror full audiobook' },
  { key: 'scifi', label: 'Sci-fi', query: 'science fiction full audiobook' },
  { key: 'children', label: 'Children', query: 'children stories full audiobook' },
  { key: 'philosophy', label: 'Philosophy', query: 'philosophy full audiobook' },
];

/** Genres shown on Home when none were picked during onboarding. */
export const DEFAULT_GENRE_KEYS = ['drama', 'detective', 'fantasy'] as const;

export const genreByKey = (key: string): Genre | undefined => GENRES.find((genre) => genre.key === key);
