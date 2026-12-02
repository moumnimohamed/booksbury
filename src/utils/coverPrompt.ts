/**
 * Prompts and sizes for the generated images: flashcard photos and book
 * covers. Kept apart from the service, which needs the file system, so they
 * can be tested on their own.
 */

/**
 * Look of every generated image: the flat vector style of Dunkey the mascot
 * (simple rounded shapes, solid fills, warm greys and cream with one hard
 * yellow accent), so pictures and mascot read as one family.
 */
export const IMAGE_STYLE =
  'flat vector illustration, simple geometric rounded shapes, solid flat colors, warm grey and cream palette with one bright yellow accent, plain light background, minimal, clean, friendly';

/**
 * Unwanted elements, sent as the negative prompt. Writing "no frame" in the
 * main prompt makes this kind of model draw a frame. A flashcard scene has no
 * text at all.
 */
export const NEGATIVE_PROMPT =
  'photo, realistic, 3d render, gradient, shading, texture, outline sketch, picture frame, border, text, letters, title, caption, signature, watermark';

/**
 * Negative prompt for a book cover. The title is wanted there, so text is not
 * banned, only extra words and the misspellings this kind of model tends to add.
 */
export const BOOK_NEGATIVE_PROMPT =
  'photo, realistic, 3d render, gradient, shading, texture, picture frame, border, caption, signature, watermark, extra text, misspelled text';

/** Lettering of the title painted on a book cover. */
export const TITLE_LETTERING = 'large bold rounded playful lettering in a flat dark colour, centered at the top of the cover';

/** Image sizes in pixels. A book cover has the shape of the covers on screen (160 by 235). */
export const IMAGE_SIZES = {
  card: { width: 768, height: 768 },
  book: { width: 640, height: 940 },
} as const;

/** Longest passage sent as a prompt. Longer text makes the address too long and the image vaguer. */
const MAX_PASSAGE_LENGTH = 300;
/** Longest title and author sent for a cover. */
const MAX_TITLE_LENGTH = 120;
const MAX_AUTHOR_LENGTH = 60;

const clean = (text: string, max: number): string => text.replace(/\s+/g, ' ').trim().slice(0, max).trim();

/** Prompt for a scene that illustrates a passage of a book (a flashcard). */
export const buildPassagePrompt = (text: string): string => {
  return `a scene illustrating: ${clean(text, MAX_PASSAGE_LENGTH)}, ${IMAGE_STYLE}`;
};

/**
 * Prompt for a book cover from the title and author, with the title written
 * on it. Quotes in the title are dropped.
 */
export const buildBookCoverPrompt = (title: string, author: string): string => {
  const name = clean(title.replace(/["“”]/g, ''), MAX_TITLE_LENGTH);
  const by = clean(author, MAX_AUTHOR_LENGTH);
  return `a book cover illustration for "${name}"${by ? ` by ${by}` : ''}, with the title "${name}" written on it in ${TITLE_LETTERING}, ${IMAGE_STYLE}`;
};
