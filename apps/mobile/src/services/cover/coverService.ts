import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import type { Audiobook, BookCover } from '@/types/audiobook';
import { useImageAttemptStore } from '@/store/imageAttemptStore';
import { useSettingsStore } from '@/store/settingsStore';
import { ChainError, orderByIds, runChain, type ChainFailure } from '@/utils/imageProviderChain';
import {
  BOOK_NEGATIVE_PROMPT,
  IMAGE_SIZES,
  NEGATIVE_PROMPT,
  buildBookCoverPrompt,
  buildPassagePrompt,
} from '@/utils/coverPrompt';

import { toDataUri } from './http';
import { CONNECTED_AI_PROVIDERS } from './connectedAis';
import { IMAGE_PROVIDERS, ProviderError, type ImageProvider, type ImageRequest } from './imageProviders';

/**
 * Generated images: flashcard photos and book covers, as minimalist flat
 * vector illustrations (prompts in src/utils/coverPrompt.ts).
 *
 * A book shows its video thumbnail until a cover is generated for it on
 * request, from its title and author.
 *
 * Images come from a chain of AIs (src/services/cover/imageProviders.ts):
 * free open-source ones, and the paid ones the learner connected. They are
 * tried one after another, in the order chosen in Profile: when one fails or
 * is busy, the next one is called, and the result says which ones were
 * skipped and why.
 *
 * Things to know:
 *  - The text of the flashcard, or the title and author of the book, is
 *    sent to the service that is tried, as part of the prompt.
 *  - These are community services with limits and no uptime guarantee, so
 *    the image is downloaded once and kept on the device.
 */
const COVERS_DIRECTORY = 'covers';

/** Longest wait accepted before retrying on its own when every service is busy. */
const MAX_AUTO_RETRY_SEC = 60;

const canStoreFiles = Platform.OS !== 'web';

export class CoverError extends Error {
  /** Set when the services ask to wait before the next image. */
  readonly retryAfterSec: number | null;
  /** Why each AI tried did not paint, in the order they were tried. */
  readonly failures: readonly ChainFailure[];

  constructor(message: string, retryAfterSec: number | null = null, failures: readonly ChainFailure[] = []) {
    super(message);
    this.name = 'CoverError';
    this.retryAfterSec = retryAfterSec;
    this.failures = failures;
  }
}

const coversDirectory = (): Directory => {
  const directory = new Directory(Paths.document, COVERS_DIRECTORY);
  if (!directory.exists) directory.create({ intermediates: true, idempotent: true });
  return directory;
};

/** What to paint, before a seed is picked. */
type PaintRequest = Omit<ImageRequest, 'seed'>;

/** A painted picture, and the AIs that were tried before the one that painted it. */
export type PaintResult = { cover: BookCover; skipped: ChainFailure[] };

/** Turns the failure of the whole chain into one message the user can act on. */
const toCoverError = (error: unknown): CoverError => {
  if (!(error instanceof ChainError)) return new CoverError('The image could not be generated. Try again later.');
  if (error.failures.length === 0) return new CoverError('No AI can paint right now. Connect one in Profile > Connect an AI.');
  if (error.isOffline) return new CoverError('The image could not be generated. Check your connection and try again.', null, error.failures);
  const seconds = error.retryAfterSec;
  if (seconds !== null) {
    return new CoverError(`The image services are busy. Try again in ${seconds} seconds.`, seconds, error.failures);
  }
  return new CoverError('No image service could paint an image right now. Try again later.', null, error.failures);
};

type PaintingSettings = { imageProviderOrder: readonly string[]; connectedAiIds: readonly string[]; isSafe: boolean };

const CONNECTED_AI_IDS = new Set(CONNECTED_AI_PROVIDERS.map((provider) => provider.id));

const newSeed = (): number => Math.floor(Math.random() * 1_000_000) + 1;

const wait = (seconds: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, seconds * 1000));

/** Runs a request once, and once more after the wait the services ask for, when it is short. */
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

/**
 * The AIs a painting tries, in order: the learner's order from Profile, without
 * the AIs that are not connected, and in Kids mode only the AIs that can filter
 * unsafe pictures. The first one is the AI that paints the next picture.
 * Pure in its inputs, so a component that passes the settings it subscribes to
 * re-renders when they change (the React Compiler caches what it cannot see change).
 */
export const paintingOrderFor = ({ imageProviderOrder, connectedAiIds, isSafe }: PaintingSettings): ImageProvider[] =>
  orderByIds(IMAGE_PROVIDERS, imageProviderOrder).filter(
    (service) =>
      (CONNECTED_AI_IDS.has(service.id) ? connectedAiIds.includes(service.id) : (service.isAvailable?.() ?? true)) &&
      (!isSafe || service.hasSafeFilter),
  );

/** `paintingOrderFor` with the current settings, for code outside React. Components pass the settings they subscribe to. */
export const paintingOrder = (isSafe: boolean): ImageProvider[] => {
  const { imageProviderOrder, connectedAiIds } = useSettingsStore.getState();
  return paintingOrderFor({ imageProviderOrder, connectedAiIds, isSafe });
};

/**
 * Paints an image from a prompt and stores it on the device as `baseName`
 * plus the extension of what the AI returned.
 */
const paint = async (request: PaintRequest, baseName: string, seed: number): Promise<PaintResult> => {
  const services = paintingOrder(request.isSafe);
  const { record } = useImageAttemptStore.getState();

  let painted;
  try {
    painted = await runChain(
      services,
      0,
      (provider) => provider.generate({ ...request, seed }),
      (error) => ({
        message: error instanceof Error ? error.message : 'Unknown error',
        retryAfterSec: error instanceof ProviderError ? error.retryAfterSec : null,
        isOffline: error instanceof ProviderError && error.isOffline,
        aiAnswer: error instanceof ProviderError ? error.aiAnswer : null,
      }),
    );
  } catch (error) {
    if (error instanceof ChainError) error.failures.forEach((failure) => record(failure.providerId, { isPainted: false, message: failure.message, at: Date.now() }));
    throw toCoverError(error);
  }

  const { result: image, providerIndex, failures } = painted;
  const provider = services[providerIndex];
  failures.forEach((failure) => record(failure.providerId, { isPainted: false, message: failure.message, at: Date.now() }));
  record(provider.id, { isPainted: true, message: '', at: Date.now() });

  if (!canStoreFiles) {
    // The browser preview has no file system: the picture travels as a data URI.
    return { cover: { url: toDataUri(image), fileName: null, seed, provider: provider.name }, skipped: failures };
  }
  const fileName = `${baseName}.${image.extension}`;
  try {
    const file = new File(coversDirectory(), fileName);
    if (!file.exists) file.create();
    await file.write(image.bytes);
  } catch {
    throw new CoverError('The image could not be saved on this device.');
  }
  return { cover: { url: image.url, fileName, seed, provider: provider.name }, skipped: failures };
};

export const coverService = {
  /** Paints a scene for a passage of text, like a flashcard. `key` names the stored file. */
  illustrate(text: string, key: string, isSafe = false, seed = newSeed()): Promise<PaintResult> {
    return paint(
      { prompt: buildPassagePrompt(text), negativePrompt: NEGATIVE_PROMPT, size: IMAGE_SIZES.card, isSafe },
      `${key}_${seed}`,
      seed,
    );
  },

  /** Paints a tall cover for a book from its title and author, with the title written on it. */
  paintBookCover(book: Pick<Audiobook, 'id' | 'title' | 'author'>, isSafe = false, seed = newSeed()): Promise<PaintResult> {
    return paint(
      {
        prompt: buildBookCoverPrompt(book.title, book.author),
        negativePrompt: BOOK_NEGATIVE_PROMPT,
        size: IMAGE_SIZES.book,
        isSafe,
      },
      `book_${book.id}_${seed}`,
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
