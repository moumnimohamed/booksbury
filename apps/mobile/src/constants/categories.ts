export type Genre = {
  key: string;
  /** Chip label. The first six come from the Figma onboarding. */
  label: string;
  /** Words searched inside the public-domain channels (src/constants/openChannels.ts). */
  query: string;
};

export const GENRES: readonly Genre[] = [
  { key: 'drama', label: 'Drama', query: 'drama' },
  { key: 'historical', label: 'Historical', query: 'historical' },
  { key: 'fantasy', label: 'Fantasy', query: 'fantasy' },
  { key: 'novel', label: 'Novel', query: 'novel' },
  { key: 'tragedy', label: 'Tragedy', query: 'tragedy' },
  { key: 'detective', label: 'Detective', query: 'detective' },
  { key: 'romance', label: 'Romance', query: 'romance' },
  { key: 'horror', label: 'Horror', query: 'horror' },
  { key: 'scifi', label: 'Sci-fi', query: 'science fiction' },
  { key: 'children', label: 'Children', query: 'children' },
  { key: 'philosophy', label: 'Philosophy', query: 'philosophy' },
];

/** Books suggested per genre on Home, each with a cover painted in advance. */
export const SUGGESTIONS_PER_GENRE = 5;

/** Genres shown on Home when none were picked during onboarding. */
export const DEFAULT_GENRE_KEYS = ['drama', 'detective', 'fantasy'] as const;

export const genreByKey = (key: string): Genre | undefined => GENRES.find((genre) => genre.key === key);
