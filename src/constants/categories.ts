export type ExploreCategory = {
  key: string;
  /** Chip label. The first four come from the Figma Explore screen. */
  label: string;
  /** Query sent to the YouTube search endpoint. */
  query: string;
};

export const EXPLORE_CATEGORIES: readonly ExploreCategory[] = [
  { key: 'trending', label: '🔥 Trending', query: 'full audiobook' },
  { key: 'romance', label: '❤️ Romance', query: 'romance full audiobook' },
  { key: 'children', label: '👶 Children', query: 'children stories full audiobook' },
  { key: 'horror', label: '👻 Horror', query: 'horror full audiobook' },
  { key: 'classics', label: '📜 Classics', query: 'classic literature full audiobook' },
  { key: 'mystery', label: '🔎 Mystery', query: 'mystery full audiobook' },
];
