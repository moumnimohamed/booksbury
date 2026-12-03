/**
 * Picking the gradient of a cover drawn for a book without a picture. Pure,
 * so it is tested on its own.
 */

/**
 * A stable index from a title, between 0 and `count - 1`: the same book
 * always gets the same gradient, on every phone and at every launch, and
 * books next to each other usually get different ones.
 */
export const gradientIndexFor = (title: string, count: number): number => {
  if (count <= 0) return 0;
  // FNV-1a: a small, well-spread string hash.
  let hash = 0x811c9dc5;
  for (const character of title.trim().toLowerCase()) {
    hash ^= character.codePointAt(0) ?? 0;
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0) % count;
};
