/**
 * Prompts and sizes for the generated images: flashcard photos and book
 * covers. Kept apart from the service, which needs the file system, so they
 * can be tested on their own.
 */

/**
 * Look of every generated image: minimalist flat design vector illustration,
 * simple rounded shapes, bold vibrant colours, no outlines.
 *
 * It describes a scene that reaches all four edges. With "minimal", "rounded
 * shapes" or a "simple background", these models tend to draw a round badge,
 * a big circle behind the subject or a small island in an empty canvas, and
 * the free ones mostly ignore the negative prompt, so the wording does the work.
 */
export const IMAGE_STYLE =
  'wide environment illustration, the scene continues past all four edges of the picture, sky across the full top and ground across the full bottom, flat design vector art, simple clean shapes, bold vibrant saturated colors, flat shading, no outlines, friendly';

/** Shapes these models add around a picture when asked for something "minimal". Never wanted. */
const NO_BADGE = 'circle, circular frame, round badge, emblem, icon, sticker, logo, medallion, vignette, isolated on white background, empty background';

/**
 * Unwanted elements, sent as the negative prompt. Writing "no frame" in the
 * main prompt makes this kind of model draw a frame. A flashcard scene has no
 * text at all.
 */
export const NEGATIVE_PROMPT = `photo, realistic, 3d render, gradient, shading, texture, outline sketch, picture frame, border, ${NO_BADGE}, text, letters, title, caption, signature, watermark`;

/**
 * Negative prompt for a book cover. The title is wanted there, so text is not
 * banned, only extra words and the misspellings this kind of model tends to add.
 */
export const BOOK_NEGATIVE_PROMPT = `photo, realistic, 3d render, gradient, shading, texture, picture frame, border, ${NO_BADGE}, caption, signature, watermark, extra text, misspelled text`;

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
