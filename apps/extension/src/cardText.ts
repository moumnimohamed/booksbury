/** Collapses the whitespace a page selection drags along (line breaks, tabs, runs of spaces). */
export const cleanCardText = (raw: string): string => raw.replace(/\s+/g, ' ').trim();
