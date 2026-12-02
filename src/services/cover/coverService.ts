import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import type { Audiobook, BookCover } from '@/types/audiobook';
import {
  BOOK_NEGATIVE_PROMPT,
  IMAGE_SIZES,
  NEGATIVE_PROMPT,
  buildBookCoverPrompt,
  buildPassagePrompt,
} from '@/utils/coverPrompt';

/**
 * Generated images: flashcard photos and book covers, in the flat vector
 * style of the mascot (prompts in src/utils/coverPrompt.ts).
 *
 * A book shows its video thumbnail until a cover is generated for it on
 * request, from its title and author. Images come from Pollinations, a free
 * and open source image generation service that needs no account.
 *
 * Things to know about the service:
 *  - The text of the flashcard, or the title and author of the book, is
 *    sent to it as part of the prompt.
 *  - Without a key it allows one image every 45 seconds per IP address and
 *    stamps a small "pollinations.ai" mark on the image.
 *  - It is a community service with no uptime guarantee, so the image is
 *    downloaded once and kept on the device.
 *
 * Another provider can be plugged in by replacing `buildImageUrl`.
 */
const ENDPOINT = 'https://image.pollinations.ai/prompt';
const COVERS_DIRECTORY = 'covers';
/** Wait used when the service does not say how long to wait. */
const DEFAULT_RETRY_SEC = 45;

/** Longest wait accepted before retrying on its own when the service is busy. */
const MAX_AUTO_RETRY_SEC = 60;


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

const coversDirectory = (): Directory => {
  const directory = new Directory(Paths.document, COVERS_DIRECTORY);
  if (!directory.exists) directory.create({ intermediates: true, idempotent: true });
  return directory;
};

type ImageSize = { width: number; height: number };

/** `isSafe` turns on the strict content filter of the service, for Kids mode. */
type ImageRequest = { prompt: string; negativePrompt: string; size: ImageSize; isSafe: boolean };

const buildImageUrl = ({ prompt, negativePrompt, size, isSafe }: ImageRequest, seed: number): string => {
  const query = new URLSearchParams({
    width: String(size.width),
    height: String(size.height),
    seed: String(seed),
    negative_prompt: negativePrompt,
    nologo: 'true',
    ...(isSafe && { safe: 'true' }),
  }).toString();
  return `${ENDPOINT}/${encodeURIComponent(prompt)}?${query}`;
};

/** Turns a refusal of the service into an error the user can act on. */
const toError = async (response: Response): Promise<CoverError> => {
  const body = (await response.json().catch(() => ({}))) as ServiceErrorBody;
  if (response.status === 402 || response.status === 429) {
    const seconds = Number(/retry after (\d+)\s*s/i.exec(body.error?.message ?? '')?.[1] ?? DEFAULT_RETRY_SEC);
    return new CoverError(
      `The free image service allows one image every 45 seconds. Try again in ${seconds} seconds.`,
      seconds,
    );
  }
  return new CoverError('The image service could not paint an image right now. Try again later.');
};

const newSeed = (): number => Math.floor(Math.random() * 1_000_000) + 1;

const wait = (seconds: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, seconds * 1000));

/** Runs a request once, and once more after the wait the service asks for, when it is short. */
export const withRetry = async <T>(request: () => Promise<T>): Promise<T> => {
  try {
    return await request();
  } catch (error) {
    const retryAfter = error instanceof CoverError ? error.retryAfterSec : null;
    if (retryAfter === null || retryAfter > MAX_AUTO_RETRY_SEC) throw error;
    await wait(retryAfter + 1);
    return request();
  }
};

/** Paints an image from a prompt and stores it on the device under `fileName`. */
const paint = async (request: ImageRequest, fileName: string, seed: number): Promise<BookCover> => {
  const url = buildImageUrl(request, seed);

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
};

export const coverService = {
  /** Paints a scene for a passage of text, like a flashcard. `key` names the stored file. */
  illustrate(text: string, key: string, isSafe = false, seed = newSeed()): Promise<BookCover> {
    return paint(
      { prompt: buildPassagePrompt(text), negativePrompt: NEGATIVE_PROMPT, size: IMAGE_SIZES.card, isSafe },
      `${key}_${seed}.jpg`,
      seed,
    );
  },

  /** Paints a tall cover for a book from its title and author, with the title written on it. */
  paintBookCover(book: Pick<Audiobook, 'id' | 'title' | 'author'>, isSafe = false, seed = newSeed()): Promise<BookCover> {
    return paint(
      {
        prompt: buildBookCoverPrompt(book.title, book.author),
        negativePrompt: BOOK_NEGATIVE_PROMPT,
        size: IMAGE_SIZES.book,
        isSafe,
      },
      `book_${book.id}_${seed}.jpg`,
      seed,
    );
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

  /** Image to show for a book: its generated cover, or else its video thumbnail. */
  resolveUri(book: Pick<Audiobook, 'thumbnailUrl' | 'cover'>): string | null {
    return book.cover ? coverService.imageUri(book.cover) : book.thumbnailUrl;
  },

  /**
   * `true` while a book shows its video thumbnail. Thumbnails are wide, so
   * covers show them whole over a blurred copy instead of cropping them.
   */
  isThumbnail(book: Pick<Audiobook, 'cover'>): boolean {
    return !book.cover;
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
