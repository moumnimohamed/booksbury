/**
 * Order in which the genres get their suggestion covers painted: the
 * learner's favourite genres first, in their order, then the others in the
 * order of `genreKeys`. Favourites that are not genres are ignored, and no
 * genre comes twice.
 */
export const coverQueueOrder = (genreKeys: readonly string[], favoriteKeys: readonly string[]): string[] => {
  const known = new Set(genreKeys);
  const favorites = favoriteKeys.filter((key) => known.has(key));
  return [...new Set([...favorites, ...genreKeys])];
};
