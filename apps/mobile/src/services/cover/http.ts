import { Buffer } from 'buffer';
import type { ParseKeys } from 'i18next';

import { i18n } from '../../i18n/i18n';

/**
 * What every image AI shares: the request and result shapes, the error they
 * throw, and the small network helpers. The free AIs are in imageProviders.ts,
 * the AIs you connect with your own key in connectedAis.ts.
 */
export type ImageRequest = {
  prompt: string;
  negativePrompt: string;
  size: { width: number; height: number };
  /** Kids mode: only AIs with a content filter are used, with the filter on. */
  isSafe: boolean;
  seed: number;
};

export type GeneratedImage = {
  bytes: ArrayBuffer;
  extension: 'jpg' | 'png' | 'webp';
  /** Where the image came from. May expire: the stored file is what the app shows. */
  url: string;
};

/** An AI refused or failed. `retryAfterSec` is set when waiting will help. */
export class ProviderError extends Error {
  readonly retryAfterSec: number | null;
  readonly isOffline: boolean;
  /** What the AI itself answered (status and error text), shown to the learner after our explanation. */
  readonly aiAnswer: string | null;

  constructor(message: string, options: { retryAfterSec?: number | null; isOffline?: boolean; aiAnswer?: string | null } = {}) {
    super(message);
    this.name = 'ProviderError';
    this.retryAfterSec = options.retryAfterSec ?? null;
    this.isOffline = options.isOffline ?? false;
    this.aiAnswer = options.aiAnswer ?? null;
  }
}

export type ImageProvider = {
  /** Stable id, saved in the learner's AI order and as the key name. Never change it. */
  id: string;
  /** Shown to the learner in the "Painted by ..." toast and in AI order. */
  name: string;
  /** One line for the AI lists, as a translation key: what it costs and how it behaves. */
  noteKey: ParseKeys;
  /** `false` when it cannot be used yet (a paid AI without a key). It is then skipped. */
  isAvailable?: () => boolean;
  /** `true` when the AI filters unsafe pictures. Kids mode only uses those. */
  hasSafeFilter: boolean;
  generate: (request: ImageRequest) => Promise<GeneratedImage>;
};

export const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** `fetch` that gives up after `timeoutMs`, and reports an unreachable service as offline. */
export const fetchWithTimeout = async (url: string, init: RequestInit, timeoutMs: number): Promise<Response> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch {
    if (controller.signal.aborted) throw new ProviderError(i18n.t('ai.errors.answerTookTooLong'));
    throw new ProviderError(i18n.t('ai.errors.unreachable'), { isOffline: true });
  } finally {
    clearTimeout(timer);
  }
};

/** Bytes of an image returned as base64 text, with or without a `data:` prefix. */
export const fromBase64 = (data: string): ArrayBuffer => {
  const bytes = Buffer.from(data.replace(/^data:[^,]*,/, ''), 'base64');
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
};

/** A `data:` URI for an image, for the web preview, which cannot store files. */
export const toDataUri = ({ bytes, extension }: Pick<GeneratedImage, 'bytes' | 'extension'>): string => {
  const mime = extension === 'jpg' ? 'image/jpeg' : `image/${extension}`;
  return `data:${mime};base64,${Buffer.from(bytes).toString('base64')}`;
};

export const extensionOf = (contentType: string): GeneratedImage['extension'] => {
  if (contentType.includes('webp')) return 'webp';
  if (contentType.includes('png')) return 'png';
  return 'jpg';
};

/** Downloads an image right away (most AI links expire), checking that the answer really is one. */
export const download = async (url: string, timeoutMs: number, init: RequestInit = {}): Promise<GeneratedImage> => {
  const response = await fetchWithTimeout(url, init, timeoutMs);
  if (!response.ok) throw new ProviderError(i18n.t('ai.errors.downloadFailed', { status: response.status }));
  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.startsWith('image/')) throw new ProviderError(i18n.t('ai.errors.notAnImage'));
  return { bytes: await response.arrayBuffer(), extension: extensionOf(contentType), url };
};

/** Reads a JSON answer, or `{}` when the body is not JSON. */
export const readJson = async <T>(response: Response): Promise<T> => (await response.json().catch(() => ({}))) as T;

/**
 * Asks `check` every `intervalMs` until it returns a value, or gives up after
 * `timeoutMs` so the next AI can be tried. `check` returns `undefined` while
 * the job is still running, and throws when the job failed.
 */
export const pollUntil = async <T>(check: () => Promise<T | undefined>, intervalMs: number, timeoutMs: number): Promise<T> => {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    await wait(intervalMs);
    const value = await check();
    if (value !== undefined) return value;
    if (Date.now() > deadline) throw new ProviderError(i18n.t('ai.errors.paintTookTooLong'));
  }
};

/** Seconds from a `Retry-After` header, or `fallbackSec`. */
export const retryAfterOf = (response: Response, fallbackSec: number): number => {
  const seconds = Number(response.headers.get('retry-after') ?? '');
  return Number.isFinite(seconds) && seconds > 0 ? seconds : fallbackSec;
};
