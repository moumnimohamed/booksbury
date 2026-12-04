/**
 * The words of an animated title, shown one after the other. Pure, so it is
 * tested on its own (tests/titleWords.test.mjs). Splitting on spaces keeps
 * Arabic words whole.
 */
export const titleWords = (title: string): string[] => title.trim().split(/\s+/).filter((word) => word.length > 0);
