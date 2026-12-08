import type { ParseKeys } from 'i18next';

import { i18n } from '@/i18n/i18n';
import { fitSize } from '@/utils/imageProviderChain';

import { CONNECTED_AI_PROVIDERS } from './connectedAis';
import { ProviderError, download, fetchWithTimeout, readJson, wait, type ImageProvider, type ImageRequest } from './http';

export { ProviderError, type GeneratedImage, type ImageProvider, type ImageRequest } from './http';

/**
 * Every AI the app can ask for a picture. They are tried one after another
 * (see `paint` in coverService.ts): when one fails or is busy, the next one
 * is called. `IMAGE_PROVIDERS` at the bottom of this file is the default
 * order. The learner can change it in Profile > AI order.
 *
 * Free, open source, no account:
 *  1. FLUX.1 schnell (Apache 2.0 model), on its public Hugging Face demo.
 *  2. Z-Image Turbo (Apache 2.0 model), on its public Hugging Face demo.
 *     The two demos give a visitor without an account only a few images a day.
 *  3. AI Horde: an open-source network of volunteers' computers. Slow, used
 *     when its queue is short.
 *
 * Then the AIs the learner connects with their own key (connectedAis.ts),
 * skipped until connected.
 *
 * Left out on purpose: Pollinations (poor pictures), closed services without
 * a key (Kavel), and the Qwen-Image demo, which refuses visitors without an
 * account.
 *
 * The prompt (the text of a flashcard, or the title and author of a book) is
 * sent to whichever AI is tried.
 */

// ------------------------------------------------- Hugging Face public demos

const SPACE_SUBMIT_TIMEOUT_MS = 40_000;
/** Covers the queue of the demo and the painting itself. */
const SPACE_RESULT_TIMEOUT_MS = 120_000;
/**
 * Visitors without an account get a small GPU allowance per IP address, good
 * for two or three images a day in a test. Once it is used up the demo
 * answers with an `error` event that carries no message, so any such error is
 * treated as "come back later".
 */
const SPACE_RETRY_SEC = 600;

type SpaceFile = { url?: string };

/**
 * An open-source model served by its public demo (a "Space") on Hugging Face,
 * through the demo's own API: a POST queues the job and returns an event id,
 * then a GET streams events until `complete` (with the file) or `error`.
 * React Native cannot read a stream as it arrives, but the stream closes after
 * the last event, so the whole text is read at once.
 *
 * `buildInputs` gives the demo's inputs in its order. `pickFile` finds the
 * image in the outputs of its `complete` event.
 */
const spaceProvider = (options: {
  id: string;
  name: string;
  noteKey: ParseKeys;
  host: string;
  endpoint: string;
  buildInputs: (request: ImageRequest) => unknown[];
  pickFile: (outputs: unknown[]) => SpaceFile | undefined;
}): ImageProvider => ({
  id: options.id,
  name: options.name,
  noteKey: options.noteKey,
  hasSafeFilter: false,
  generate: async (request) => {
    const base = `https://${options.host}/gradio_api/call/${options.endpoint}`;
    const submit = await fetchWithTimeout(
      base,
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ data: options.buildInputs(request) }) },
      SPACE_SUBMIT_TIMEOUT_MS,
    );
    const { event_id: eventId } = await readJson<{ event_id?: string }>(submit);
    if (!submit.ok || !eventId) throw new ProviderError(i18n.t('ai.errors.refused', { status: submit.status }));

    const stream = await fetchWithTimeout(`${base}/${eventId}`, {}, SPACE_RESULT_TIMEOUT_MS);
    const events = await stream.text().catch(() => '');
    const completed = /event: complete\s*\ndata: (.*)/.exec(events)?.[1];
    if (!completed) throw new ProviderError(i18n.t('ai.errors.allowanceUsedUp'), { retryAfterSec: SPACE_RETRY_SEC });

    let outputs: unknown[];
    try {
      outputs = JSON.parse(completed) as unknown[];
    } catch {
      throw new ProviderError(i18n.t('ai.errors.unreadable'));
    }
    const fileUrl = options.pickFile(outputs)?.url;
    if (!fileUrl) throw new ProviderError(i18n.t('ai.errors.noImage'));
    return download(fileUrl, SPACE_SUBMIT_TIMEOUT_MS);
  },
});

const FLUX_MAX_SIDE = 1024;
/** The demo takes sizes on a 32 pixel grid. */
const FLUX_GRID = 32;
/** FLUX.1 schnell is built for 4 steps. */
const FLUX_STEPS = 4;

/**
 * FLUX.1 schnell by Black Forest Labs (Apache 2.0), on its official demo.
 * A few seconds per image. It takes no negative prompt.
 */
const fluxSchnell = spaceProvider({
  id: 'flux-schnell',
  name: 'FLUX.1 schnell',
  noteKey: 'ai.notes.freeOpenModel',
  host: 'black-forest-labs-flux-1-schnell.hf.space',
  endpoint: 'infer',
  // Inputs of the demo: prompt, seed, randomize_seed, width, height, num_inference_steps.
  buildInputs: ({ prompt, seed, size }) => {
    const { width, height } = fitSize(size, FLUX_MAX_SIDE, FLUX_GRID);
    return [prompt, seed, false, width, height, FLUX_STEPS];
  },
  pickFile: (outputs) => outputs[0] as SpaceFile | undefined,
});

/** The demo only accepts sizes from its own list. These two are its square and its tall (2:3) ones. */
const Z_IMAGE_SQUARE = '1024x1024 ( 1:1 )';
const Z_IMAGE_TALL = '832x1248 ( 2:3 )';
const Z_IMAGE_STEPS = 8;
const Z_IMAGE_SHIFT = 3;

/**
 * Z-Image Turbo by Tongyi-MAI (Apache 2.0), on its official demo. About ten
 * seconds per image. It takes no negative prompt.
 */
const zImageTurbo = spaceProvider({
  id: 'z-image-turbo',
  name: 'Z-Image Turbo',
  noteKey: 'ai.notes.freeOpenModel',
  host: 'tongyi-mai-z-image-turbo.hf.space',
  endpoint: 'generate',
  // Inputs of the demo: prompt, resolution, seed, steps, shift, random_seed, gallery_images.
  buildInputs: ({ prompt, seed, size }) => [prompt, size.height > size.width ? Z_IMAGE_TALL : Z_IMAGE_SQUARE, seed, Z_IMAGE_STEPS, Z_IMAGE_SHIFT, false, []],
  // Outputs: a gallery (a list of { image }), then the seed twice.
  pickFile: (outputs) => (outputs[0] as { image?: SpaceFile }[] | undefined)?.[0]?.image,
});

// -------------------------------------------------------------------- AI Horde

const HORDE_API = 'https://aihorde.net/api/v2';
/** The shared anonymous key documented by AI Horde. It is public, not a secret. */
const HORDE_ANONYMOUS_KEY = '0000000000';
/** AI Horde asks every client to name itself. No user detail goes in it. */
const HORDE_HEADERS = { apikey: HORDE_ANONYMOUS_KEY, 'Client-Agent': 'dunkey:1.0:anonymous', 'Content-Type': 'application/json' };
/** Anonymous jobs are capped just under 580 pixels a side, on a 64 pixel grid. */
const HORDE_MAX_SIDE = 576;
const HORDE_GRID = 64;
const HORDE_STEPS = 20;
const HORDE_REQUEST_TIMEOUT_MS = 30_000;
const HORDE_POLL_MS = 5_000;
/**
 * The anonymous queue runs from seconds to a quarter of an hour. The app
 * only waits when the queue is short, and gives the job back otherwise.
 */
const HORDE_MAX_WAIT_SEC = 150;

type HordeSubmit = { id?: string; message?: string };
type HordeCheck = { done?: boolean; faulted?: boolean; is_possible?: boolean; wait_time?: number };
type HordeStatus = { generations?: { img?: string; censored?: boolean }[] };

const hordeJson = async <T>(path: string, init: RequestInit): Promise<T> => {
  const response = await fetchWithTimeout(`${HORDE_API}${path}`, { ...init, headers: HORDE_HEADERS }, HORDE_REQUEST_TIMEOUT_MS);
  const body = await readJson<T & { message?: string }>(response);
  if (!response.ok) throw new ProviderError(body.message ?? i18n.t('ai.errors.refused', { status: response.status }));
  return body;
};

/** Tells AI Horde the job is no longer wanted, so volunteers do not paint it for nothing. */
const hordeCancel = (jobId: string): void => {
  void fetchWithTimeout(`${HORDE_API}/generate/status/${jobId}`, { method: 'DELETE', headers: HORDE_HEADERS }, HORDE_REQUEST_TIMEOUT_MS).catch(() => undefined);
};

/**
 * AI Horde (open source, github.com/Haidra-Org/AI-Horde): volunteers'
 * computers paint the image with open models. Free and without limit per
 * day, but slow: the job is queued, polled, then downloaded. Its content
 * filter is always on.
 */
const aiHorde: ImageProvider = {
  id: 'ai-horde',
  name: 'AI Horde',
  noteKey: 'ai.notes.aiHorde',
  hasSafeFilter: true,
  generate: async ({ prompt, negativePrompt, size, seed }) => {
    const { width, height } = fitSize(size, HORDE_MAX_SIDE, HORDE_GRID);
    const job = await hordeJson<HordeSubmit>('/generate/async', {
      method: 'POST',
      body: JSON.stringify({
        // AI Horde reads what follows "###" as the negative prompt.
        prompt: `${prompt} ### ${negativePrompt}`,
        params: { width, height, steps: HORDE_STEPS, n: 1, seed: String(seed) },
        nsfw: false,
        censor_nsfw: true,
        r2: true,
      }),
    });
    if (!job.id) throw new ProviderError(job.message ?? i18n.t('ai.errors.notAccepted'));

    const deadline = Date.now() + HORDE_MAX_WAIT_SEC * 1000;
    try {
      for (;;) {
        const check = await hordeJson<HordeCheck>(`/generate/check/${job.id}`, { method: 'GET' });
        if (check.done) break;
        if (check.faulted || check.is_possible === false) throw new ProviderError(i18n.t('ai.errors.couldNotPaint'));
        const waitSec = check.wait_time ?? 0;
        if (waitSec > HORDE_MAX_WAIT_SEC) throw new ProviderError(i18n.t('ai.errors.queueTooLong'), { retryAfterSec: HORDE_MAX_WAIT_SEC });
        if (Date.now() > deadline) throw new ProviderError(i18n.t('ai.errors.queueTookTooLong'), { retryAfterSec: HORDE_MAX_WAIT_SEC });
        await wait(HORDE_POLL_MS);
      }
    } catch (error) {
      hordeCancel(job.id);
      throw error;
    }

    const status = await hordeJson<HordeStatus>(`/generate/status/${job.id}`, { method: 'GET' });
    const generation = status.generations?.[0];
    if (!generation?.img) throw new ProviderError(i18n.t('ai.errors.noImage'));
    if (generation.censored) throw new ProviderError(i18n.t('ai.errors.contentFiltered'));
    return download(generation.img, HORDE_REQUEST_TIMEOUT_MS);
  },
};

/** The free AIs, fast ones first, the slow volunteer queue last. */
export const FREE_PROVIDERS: readonly ImageProvider[] = [fluxSchnell, zImageTurbo, aiHorde];

/**
 * Every AI, in the default order: the free ones, then the AIs the learner
 * connects (skipped until connected). The learner can change the order in
 * Profile.
 */
export const IMAGE_PROVIDERS: readonly ImageProvider[] = [...FREE_PROVIDERS, ...CONNECTED_AI_PROVIDERS];
