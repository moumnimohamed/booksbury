import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import type { Audiobook, BookCover } from '@/types/audiobook';

/**
 * Paintings for flashcards, and the image shown for a book.
 *
 * Books always show their video thumbnail. Only flashcards get a painting,
 * generated from the passage with Pollinations, a free and open source image
 * generation service that needs no account.
 *
 * Things to know about the service:
 *  - The text of the flashcard is sent to it as part of the prompt.
 *  - Without a key it allows one image every 45 seconds per IP address and
 *    stamps a small "pollinations.ai" mark on the image.
 *  - It is a community service with no uptime guarantee, so the image is
 *    downloaded once and kept on the device.
 *
 * Another provider can be plugged in by replacing `buildImageUrl`.
 */
const ENDPOINT = 'https://image.pollinations.ai/prompt';
const COVERS_DIRECTORY = 'covers';
/** Square, as flashcards show it. */
const IMAGE_SIZE = 768;
/** Wait used when the service does not say how long to wait. */
const DEFAULT_RETRY_SEC = 45;

const STYLE = 'classical oil painting, old masters style, hand painted, visible brush strokes, warm muted palette';
// Unwanted elements go in the negative prompt. Writing "no frame" in the main
// prompt makes this kind of model draw a frame.
const NEGATIVE = 'picture frame, border, text, letters, caption, signature';

const canStoreFiles = Platform.OS !== 'web';

export class CoverError extends Error {
  /** Set when the service asks to wait before the next image. */
  readonly retryAfterSec: number | null;

  constructor(message: string, retryAfterSec: number | null = null) {
    super(message);
    this.name = 'CoverError';
    this.retryAfterSec = retryAfterSec;
  }
}

type ServiceErrorBody = { error?: { code?: string; message?: string } };

function coversDirectory(): Directory {
  const directory = new Directory(Paths.document, COVERS_DIRECTORY);
  if (!directory.exists) directory.create({ intermediates: true, idempotent: true });
  return directory;
}

/** Longest passage sent as a prompt. Longer text makes the address too long and the image vaguer. */
const MAX_PASSAGE_LENGTH = 300;

/** Prompt for a scene that illustrates a passage of a book. */
export function buildPassagePrompt(text: string): string {
  const passage = text.replace(/\s+/g, ' ').trim().slice(0, MAX_PASSAGE_LENGTH);
  return `a scene illustrating: ${passage}, ${STYLE}`;
}

function buildImageUrl(prompt: string, seed: number): string {
  const query = new URLSearchParams({
    width: String(IMAGE_SIZE),
    height: String(IMAGE_SIZE),
    seed: String(seed),
    negative_prompt: NEGATIVE,
    nologo: 'true',
  }).toString();
  return `${ENDPOINT}/${encodeURIComponent(prompt)}?${query}`;
}

/** Turns a refusal of the service into an error the user can act on. */
async function toError(response: Response): Promise<CoverError> {
  const body = (await response.json().catch(() => ({}))) as ServiceErrorBody;
  if (response.status === 402 || response.status === 429) {
    const seconds = Number(/retry after (\d+)\s*s/i.exec(body.error?.message ?? '')?.[1] ?? DEFAULT_RETRY_SEC);
    return new CoverError(
      `The free image service allows one image every 45 seconds. Try again in ${seconds} seconds.`,
      seconds,
    );
  }
  return new CoverError('The image service could not paint an image right now. Try again later.');
}

const newSeed = (): number => Math.floor(Math.random() * 1_000_000) + 1;

/** Paints an image from a prompt and stores it on the device under `fileName`. */
async function paint(prompt: string, fileName: string, seed: number): Promise<BookCover> {
  const url = buildImageUrl(prompt, seed);

  if (!canStoreFiles) {
    // The browser preview has no file system. The address is stable for a
    // given prompt and seed, so the image component loads it directly.
    return { url, fileName: null, seed };
  }

  let response: Response;
  try {
    response = await fetch(url);
  } catch {
    throw new CoverError('The image could not be generated. Check your connection and try again.');
  }
  if (!response.ok) throw await toError(response);
  if (!(response.headers.get('content-type') ?? '').startsWith('image/')) {
    throw new CoverError('The image service returned something that is not an image. Try again later.');
  }

  try {
    const file = new File(coversDirectory(), fileName);
    if (!file.exists) file.create();
    await file.write(await response.arrayBuffer());
  } catch {
    throw new CoverError('The image could not be saved on this device.');
  }
  return { url, fileName, seed };
}

export const coverService = {
  /** Paints a scene for a passage of text, like a flashcard. `key` names the stored file. */
  illustrate(text: string, key: string, seed = newSeed()): Promise<BookCover> {
    return paint(buildPassagePrompt(text), `${key}_${seed}.jpg`, seed);
  },

  /** Copies a photo picked from the device into the app, so it stays when the original is deleted. */
  saveImage(uri: string, key: string): BookCover {
    if (!canStoreFiles) return { url: uri, fileName: null, seed: 0 };
    const extension = /\.(png|webp|heic|jpe?g)$/i.exec(uri)?.[1]?.toLowerCase() ?? 'jpg';
    const fileName = `${key}_${Date.now()}.${extension}`;
    try {
      new File(uri).copy(new File(coversDirectory(), fileName));
    } catch {
      throw new CoverError('The photo could not be saved on this device.');
    }
    return { url: uri, fileName, seed: 0 };
  },

  /** Address of a generated image: the stored file when there is one. */
  imageUri(image: BookCover): string {
    if (image.fileName && canStoreFiles) {
      return new File(Paths.document, COVERS_DIRECTORY, image.fileName).uri;
    }
    return image.url;
  },

  /** Image to show for a book: always its video thumbnail. */
  resolveUri(book: Pick<Audiobook, 'thumbnailUrl'>): string | null {
    return book.thumbnailUrl;
  },

  /** Deletes a stored painting. */
  discard(cover: BookCover | null | undefined): void {
    if (!cover?.fileName || !canStoreFiles) return;
    try {
      const file = new File(Paths.document, COVERS_DIRECTORY, cover.fileName);
      if (file.exists) file.delete();
    } catch {
      // A leftover image only costs disk space.
    }
  },
};
