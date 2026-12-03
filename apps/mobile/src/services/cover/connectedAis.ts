import * as SecureStore from 'expo-secure-store';

import { useSettingsStore } from '@/store/settingsStore';
import { byShape, findImageBlock, hasCode, imageExtensionOf, isHttpsOn, isKeyRefusal, isQuotaExhausted, messageOf } from '@/utils/connectedAiAnswer';

import {
  ProviderError,
  download,
  extensionOf,
  fetchWithTimeout,
  fromBase64,
  pollUntil,
  readJson,
  retryAfterOf,
  type GeneratedImage,
  type ImageProvider,
  type ImageRequest,
} from './http';

/**
 * The image AIs the learner connects with their OWN key. Each one bills the
 * pictures to the learner's account with that company. Keys are kept in the
 * phone's secure storage (Keychain on iOS, Keystore on Android), never in the
 * app's plain storage, and are only sent to that company's API.
 *
 * To add an AI, write a `ConnectedAi` and put it in `CONNECTED_AIS`. Most APIs
 * follow one of three shapes, with helpers below: a synchronous JSON answer
 * (base64 or a link), a job to poll, or a multipart form that returns bytes.
 */

export type KeyCheck = 'valid' | 'refused' | 'unreachable';

export type ConnectedAi = {
  /** Stable id: the key name in secure storage and the id in AI order. Never change it. */
  id: string;
  /** What the learner knows it as: "ChatGPT", "Gemini". */
  name: string;
  company: string;
  group: 'popular' | 'china' | 'others';
  /** Where the learner creates a key. */
  keysPage: string;
  keyPlaceholder: string;
  /** Price and conditions in a few words: "About $0.04 per image". */
  note: string;
  /** Free credits for new accounts, when the company gives some. */
  freeCredits?: string;
  /** Anything to do in the company's console before the key works. */
  setupHint?: string;
  /** `true` when the company documents moderation of the pictures. Kids mode only uses those. */
  hasSafeFilter: boolean;
  /** Checks a key without painting (and so without paying for) an image. */
  verifyKey: (key: string) => Promise<KeyCheck>;
  generate: (request: ImageRequest, key: string) => Promise<GeneratedImage>;
};

// ------------------------------------------------------------- Shared helpers

export const KEY_CHECK_TIMEOUT_MS = 20_000;
export const GENERATE_TIMEOUT_MS = 120_000;
/** Interval and limit when an AI hands back a job to poll. */
export const POLL_MS = 4_000;
export const POLL_TIMEOUT_MS = 120_000;
/** Wait used when an AI says it is busy without saying for how long. */
export const BUSY_RETRY_SEC = 20;

/**
 * Checks a key with a request that costs nothing. 401 or 403, or an error
 * text saying the key is wrong, means refused. `acceptedStatuses` are errors
 * that still prove the key was accepted: for the AIs without a key-check
 * endpoint, an empty request or a made-up job id gets past the key check and
 * is then rejected for its content (400, 404, 422) without painting anything.
 */
export const verifyWithProbe = async (url: string, init: RequestInit, acceptedStatuses: readonly number[] = []): Promise<KeyCheck> => {
  try {
    const response = await fetchWithTimeout(url, init, KEY_CHECK_TIMEOUT_MS);
    if (response.ok) return 'valid';
    if (response.status === 401 || response.status === 403) return 'refused';
    const answer = await readJson<unknown>(response);
    if (isKeyRefusal(messageOf(answer)) || hasCode(answer, ['API_KEY_INVALID'])) return 'refused';
    return acceptedStatuses.includes(response.status) ? 'valid' : 'unreachable';
  } catch {
    return 'unreachable';
  }
};

/** Checks a key with a cheap GET: 401 or 403 means the key was refused. */
export const verifyWithGet = (url: string, headers: Record<string, string>): Promise<KeyCheck> => verifyWithProbe(url, { headers });

/** Checks a key with an empty POST that is refused for its content once the key is accepted. */
const verifyWithEmptyPost = (url: string, headers: Record<string, string>): Promise<KeyCheck> =>
  verifyWithProbe(url, { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: '{}' }, [400, 404, 422]);

/**
 * Turns a failed answer into the error the chain understands: a refused key
 * and a missing credit are said plainly (waiting will not fix them), a busy
 * AI gets a wait. `isBilling` recognises the company's own "no credit" codes.
 */
export const failFromResponse = (response: Response, message: string | undefined, isBilling = false): ProviderError => {
  // The AI's own words go with our explanation, so the learner can read what it actually said.
  const aiAnswer = message ? `${response.status} ${message}` : `${response.status}`;
  if (response.status === 401 || isKeyRefusal(message)) {
    return new ProviderError('Your key was refused. Check it in Profile > Connect an AI.', { aiAnswer });
  }
  if (response.status === 402 || isBilling || isQuotaExhausted(message)) {
    return new ProviderError('Your account cannot pay for images yet: add credit or turn on billing for this key.', { aiAnswer });
  }
  if (response.status === 429) {
    return new ProviderError('It is busy right now.', { retryAfterSec: retryAfterOf(response, BUSY_RETRY_SEC), aiAnswer });
  }
  return new ProviderError(`It refused (${response.status}).`, { aiAnswer });
};

/** `failFromResponse` with the message and billing codes read from the JSON answer. */
const failFromAnswer = (response: Response, answer: unknown, billingCodes: readonly string[] = []): ProviderError =>
  failFromResponse(response, messageOf(answer), hasCode(answer, billingCodes));

/** `"1:1"` or `"2:3"`: the shape of a card picture or a tall book cover. */
export const aspectOf = (size: ImageRequest['size']): '1:1' | '2:3' => byShape(size, '1:1', '2:3');

/** For AIs without a negative prompt: what to avoid, said in words. */
export const withAvoid = ({ prompt, negativePrompt }: Pick<ImageRequest, 'prompt' | 'negativePrompt'>): string => `${prompt}. Avoid: ${negativePrompt}.`;

const CONTENT_FILTERED = 'Its content filter blocked this image.';

/** A JSON POST that waits for the picture (or for a job id). */
const postJson = async <T>(url: string, headers: Record<string, string>, body: unknown): Promise<{ response: Response; answer: T }> => {
  const response = await fetchWithTimeout(
    url,
    { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(body) },
    GENERATE_TIMEOUT_MS,
  );
  return { response, answer: await readJson<T>(response) };
};

/** A multipart POST, for the APIs that take a form instead of JSON. */
const postForm = (url: string, headers: Record<string, string>, fields: Record<string, string>): Promise<Response> => {
  const form = new FormData();
  Object.entries(fields).forEach(([name, value]) => form.append(name, value));
  return fetchWithTimeout(url, { method: 'POST', headers, body: form }, GENERATE_TIMEOUT_MS);
};

/** An image returned as base64 text. Its type is read from its first bytes. */
const fromBase64Image = (data: string, url: string): GeneratedImage => {
  const bytes = fromBase64(data);
  return { bytes, extension: imageExtensionOf(bytes), url };
};

/**
 * Polls a job with GET until `read` returns the image link. `read` returns
 * `undefined` while the job runs and throws when it failed. The link is then
 * downloaded at once: most of them expire within minutes.
 */
const pollForImage = async <T>(url: string, headers: Record<string, string>, read: (answer: T) => string | undefined): Promise<GeneratedImage> => {
  const imageUrl = await pollUntil(
    async () => {
      const response = await fetchWithTimeout(url, { headers }, KEY_CHECK_TIMEOUT_MS);
      const answer = await readJson<T>(response);
      if (!response.ok) throw failFromAnswer(response, answer);
      return read(answer);
    },
    POLL_MS,
    POLL_TIMEOUT_MS,
  );
  return download(imageUrl, GENERATE_TIMEOUT_MS);
};

// ---------------------------------------------------------------- ChatGPT

const OPENAI_API = 'https://api.openai.com/v1';
/** OpenAI's current image model (gpt-image-1 was shut down in October 2026, DALL·E in May 2026). */
const OPENAI_MODEL = 'gpt-image-2.5-sunburst';
const OPENAI_BILLING_CODES = [
  'credit_balance_exhausted',
  'insufficient_quota',
  'organization_spend_limit_exceeded',
  'project_spend_limit_exceeded',
  'organization_usage_limit_exceeded',
];

type OpenAiAnswer = { data?: { b64_json?: string }[]; error?: { message?: string; code?: string; type?: string } };

/** ChatGPT's image model through the OpenAI API. Synchronous, base64. Its moderation is always on. */
const chatGpt: ConnectedAi = {
  id: 'chatgpt',
  name: 'ChatGPT',
  company: 'OpenAI',
  group: 'popular',
  keysPage: 'https://platform.openai.com/api-keys',
  keyPlaceholder: 'sk-...',
  note: 'Paid per image on your OpenAI account. ChatGPT Plus does not include it.',
  hasSafeFilter: true,
  verifyKey: (key) => verifyWithGet(`${OPENAI_API}/models`, { Authorization: `Bearer ${key}` }),
  generate: async (request, key) => {
    const response = await fetchWithTimeout(
      `${OPENAI_API}/images/generations`,
      {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: OPENAI_MODEL,
          prompt: withAvoid(request),
          size: aspectOf(request.size) === '2:3' ? '1024x1536' : '1024x1024',
          // The lowest quality is the fastest, which suits a small card picture.
          quality: 'low',
          output_format: 'jpeg',
          moderation: 'auto',
          n: 1,
        }),
      },
      GENERATE_TIMEOUT_MS,
    );
    const answer = await readJson<OpenAiAnswer>(response);
    const image = answer.data?.[0]?.b64_json;
    if (response.ok && image) return { bytes: fromBase64(image), extension: 'jpg', url: `${OPENAI_API}/images/generations` };
    const isBilling = OPENAI_BILLING_CODES.includes(answer.error?.code ?? '') || answer.error?.type === 'insufficient_quota';
    throw failFromResponse(response, answer.error?.message, isBilling);
  },
};

// ----------------------------------------------------------------- Gemini

const GEMINI_API = 'https://generativelanguage.googleapis.com/v1beta';

/**
 * Google's image model (Nano Banana) through the Gemini Interactions API.
 * Synchronous, base64. No seed and no negative prompt. Google answers a bad
 * key with 400 API_KEY_INVALID, which `verifyWithProbe` reads as refused.
 */
const gemini: ConnectedAi = {
  id: 'gemini',
  name: 'Gemini',
  company: 'Google',
  group: 'popular',
  keysPage: 'https://aistudio.google.com/apikey',
  keyPlaceholder: 'AIza...',
  note: 'About $0.03 per image on your Google Cloud billing. The free tier does not include images.',
  setupHint: 'Turn on billing for the project of this key in Google AI Studio: images are not in the free tier.',
  hasSafeFilter: true,
  verifyKey: (key) => verifyWithGet(`${GEMINI_API}/models`, { 'x-goog-api-key': key }),
  generate: async (request, key) => {
    const url = `${GEMINI_API}/interactions`;
    const { response, answer } = await postJson<unknown>(
      url,
      { 'x-goog-api-key': key, 'Api-Revision': '2026-05-20' },
      {
        model: 'gemini-nano-banana-2.1',
        input: [{ type: 'text', text: withAvoid(request) }],
        response_format: { type: 'image', mime_type: 'image/jpeg', aspect_ratio: aspectOf(request.size), image_size: '1K' },
      },
    );
    // Inferred from the docs: the image block is in `steps[].content[]`, so the whole answer is searched for it.
    const block = response.ok ? findImageBlock(answer) : undefined;
    if (block) return { bytes: fromBase64(block.data), extension: extensionOf(block.mimeType ?? 'image/jpeg'), url };
    if (response.ok) throw new ProviderError('It returned no image.');
    // FAILED_PRECONDITION is Google's answer when billing is off for the project.
    throw failFromAnswer(response, answer, ['payment_required', 'failed_precondition']);
  },
};

// ------------------------------------------------------------------ Stability

const STABILITY_API = 'https://api.stability.ai';

type StabilityAnswer = { image?: string; finish_reason?: string };

/** Stable Image Core: a multipart form, answered with base64 JSON. */
const stability: ConnectedAi = {
  id: 'stability',
  name: 'Stability',
  company: 'Stability AI',
  group: 'popular',
  keysPage: 'https://platform.stability.ai/account/keys',
  keyPlaceholder: 'sk-...',
  note: 'Paid per image on your Stability account: 3 credits ($0.03) per image.',
  freeCredits: '25 free credits',
  hasSafeFilter: true,
  verifyKey: (key) => verifyWithGet(`${STABILITY_API}/v1/user/balance`, { Authorization: `Bearer ${key}` }),
  generate: async (request, key) => {
    const url = `${STABILITY_API}/v2beta/stable-image/generate/core`;
    const response = await postForm(
      url,
      { Authorization: `Bearer ${key}`, Accept: 'application/json' },
      {
        prompt: request.prompt,
        negative_prompt: request.negativePrompt,
        aspect_ratio: aspectOf(request.size),
        seed: String(request.seed),
        output_format: 'jpeg',
      },
    );
    const answer = await readJson<StabilityAnswer>(response);
    if (response.ok && answer.finish_reason === 'CONTENT_FILTERED') throw new ProviderError(CONTENT_FILTERED);
    if (response.ok && answer.image) return { bytes: fromBase64(answer.image), extension: 'jpg', url };
    throw failFromAnswer(response, answer);
  },
};

// ----------------------------------------------------------------------- FLUX

const BFL_API = 'https://api.bfl.ai/v1';
const BFL_FAILED = ['Error', 'Failed', 'Request Moderated', 'Content Moderated'];

type BflSubmit = { id?: string; polling_url?: string };
type BflResult = { status?: string; result?: { sample?: string } };

/**
 * FLUX.2 pro on Black Forest Labs' own API: a job to poll. Not the free
 * FLUX.1 schnell demo, which is another entry of AI order.
 */
const fluxPro: ConnectedAi = {
  id: 'flux-pro',
  name: 'FLUX Pro',
  company: 'Black Forest Labs',
  group: 'popular',
  keysPage: 'https://dashboard.bfl.ai',
  keyPlaceholder: 'API key',
  note: 'About $0.03 to $0.04 per image, from credits bought on your Black Forest Labs account.',
  hasSafeFilter: true,
  verifyKey: (key) => verifyWithGet(`${BFL_API}/credits`, { 'x-key': key }),
  generate: async (request, key) => {
    const { response, answer } = await postJson<BflSubmit>(
      `${BFL_API}/flux-2-pro`,
      { 'x-key': key },
      {
        prompt: withAvoid(request),
        width: 1024,
        height: byShape(request.size, 1024, 1536),
        seed: request.seed,
        output_format: 'jpeg',
        // 0 is the strictest moderation, 2 the default.
        safety_tolerance: request.isSafe ? 0 : 2,
      },
    );
    if (!response.ok) throw failFromAnswer(response, answer);
    const pollingUrl = answer.polling_url;
    // The key is sent to the polling link, so it must stay on bfl.ai.
    if (!pollingUrl || !isHttpsOn(pollingUrl, 'bfl.ai')) throw new ProviderError('It did not accept the image.');
    return pollForImage<BflResult>(pollingUrl, { 'x-key': key }, ({ status, result }) => {
      if (status && BFL_FAILED.includes(status)) throw new ProviderError(status.includes('Moderated') ? CONTENT_FILTERED : 'It could not paint this image.');
      return status === 'Ready' ? result?.sample : undefined;
    });
  },
};

// ------------------------------------------------------------------- Ideogram

const IDEOGRAM_URL = 'https://api.ideogram.ai/v2/image/generate/ideogram-4-5';

type IdeogramAnswer = { data?: { url?: string; is_image_safe?: boolean }[] };

/** Ideogram 4.5 at the lowest quality. Synchronous, a link to download. */
const ideogram: ConnectedAi = {
  id: 'ideogram',
  name: 'Ideogram',
  company: 'Ideogram',
  group: 'popular',
  keysPage: 'https://ideogram.ai/manage-api',
  keyPlaceholder: 'API key',
  note: 'About $0.03 per image at low quality, paid on your Ideogram API account.',
  setupHint: 'If the link does not open the keys, go to Settings > API on ideogram.ai.',
  hasSafeFilter: true,
  // `dry_run` checks and prices the request without painting or billing it.
  verifyKey: (key) =>
    verifyWithProbe(`${IDEOGRAM_URL}?dry_run=true`, {
      method: 'POST',
      headers: { 'Api-Key': key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: 'a red apple', size: '1024x1024', quality: 'low', num_images: 1 }),
    }),
  generate: async (request, key) => {
    const { response, answer } = await postJson<IdeogramAnswer>(
      IDEOGRAM_URL,
      { 'Api-Key': key },
      { prompt: withAvoid(request), size: byShape(request.size, '1024x1024', '832x1248'), quality: 'low', seed: request.seed, num_images: 1 },
    );
    if (!response.ok) throw failFromAnswer(response, answer);
    const image = answer.data?.[0];
    if (image?.is_image_safe === false) throw new ProviderError(CONTENT_FILTERED);
    if (!image?.url) throw new ProviderError('It returned no image.');
    return download(image.url, GENERATE_TIMEOUT_MS);
  },
};

// ------------------------------------------------------------------- Leonardo

const LEONARDO_API = 'https://cloud.leonardo.ai/api/rest';

type LeonardoSubmit = { generationId?: string; sdGenerationJob?: { generationId?: string } };
type LeonardoResult = { generations_by_pk?: { status?: string; generated_images?: { url?: string; nsfw?: boolean }[] } };

/** Leonardo's Lucid Origin model: a job to poll. Pictures flagged as unsafe are skipped in Kids mode. */
const leonardo: ConnectedAi = {
  id: 'leonardo',
  name: 'Leonardo',
  company: 'Leonardo.Ai (Canva)',
  group: 'popular',
  keysPage: 'https://app.leonardo.ai/api-access',
  keyPlaceholder: 'API key',
  note: 'Paid per image from the API credits of your Leonardo account.',
  hasSafeFilter: true,
  verifyKey: (key) => verifyWithGet(`${LEONARDO_API}/v1/me`, { Authorization: `Bearer ${key}` }),
  generate: async (request, key) => {
    const headers = { Authorization: `Bearer ${key}`, Accept: 'application/json' };
    const { response, answer } = await postJson<LeonardoSubmit>(`${LEONARDO_API}/v2/generations`, headers, {
      model: 'lucid-origin',
      public: false,
      parameters: { prompt: withAvoid(request), width: 1024, height: byShape(request.size, 1024, 1536), quantity: 1, seed: request.seed },
    });
    const generationId = answer.generationId ?? answer.sdGenerationJob?.generationId;
    if (!response.ok || !generationId) throw failFromAnswer(response, answer);
    return pollForImage<LeonardoResult>(`${LEONARDO_API}/v1/generations/${generationId}`, headers, ({ generations_by_pk: generation }) => {
      if (generation?.status === 'FAILED') throw new ProviderError('It could not paint this image.');
      if (generation?.status !== 'COMPLETE') return undefined;
      const images = generation.generated_images ?? [];
      const image = images.find((candidate) => !!candidate.url && !(request.isSafe && candidate.nsfw));
      if (!image?.url) throw new ProviderError(images.length > 0 ? CONTENT_FILTERED : 'It returned no image.');
      return image.url;
    });
  },
};

// -------------------------------------------------------------------- Recraft

type RecraftAnswer = { data?: { b64_json?: string }[] };

/** Recraft V4.1. Synchronous, base64 PNG. */
const recraft: ConnectedAi = {
  id: 'recraft',
  name: 'Recraft',
  company: 'Recraft',
  group: 'popular',
  keysPage: 'https://www.recraft.ai/app/api/api-keys',
  keyPlaceholder: 'API key',
  note: 'About $0.035 per image, from API units bought on your Recraft account.',
  hasSafeFilter: false,
  verifyKey: (key) => verifyWithGet('https://external.api.recraft.ai/v1/users/me', { Authorization: `Bearer ${key}` }),
  generate: async (request, key) => {
    const url = 'https://external.api.recraft.ai/v1/images/generations';
    const { response, answer } = await postJson<RecraftAnswer>(
      url,
      { Authorization: `Bearer ${key}` },
      {
        prompt: withAvoid(request),
        model: 'recraftv4_1',
        size: aspectOf(request.size),
        random_seed: request.seed,
        n: 1,
        response_format: 'b64_json',
        image_format: 'png',
      },
    );
    const image = answer.data?.[0]?.b64_json;
    if (response.ok && image) return { bytes: fromBase64(image), extension: 'png', url };
    throw failFromAnswer(response, answer, ['not_enough_credits']);
  },
};

// ----------------------------------------------------------------------- Qwen

const DASHSCOPE_API = 'https://dashscope-intl.aliyuncs.com/api/v1';
/** DashScope refuses a longer negative prompt. */
const QWEN_NEGATIVE_MAX = 500;

type QwenAnswer = { output?: { choices?: { message?: { content?: { image?: string }[] } }[] } };

/** Qwen-Image 2.0 on Alibaba Cloud Model Studio (Singapore). Synchronous, a PNG link valid 24 hours. */
const qwen: ConnectedAi = {
  id: 'qwen',
  name: 'Qwen',
  company: 'Alibaba Cloud',
  group: 'china',
  keysPage: 'https://modelstudio.console.alibabacloud.com/ap-southeast-1/settings/api-key',
  keyPlaceholder: 'sk-...',
  note: 'Paid per image on your Alibaba Cloud Model Studio account.',
  setupHint: 'Create the key in the Singapore region of the Model Studio console: keys of other regions are refused.',
  hasSafeFilter: false,
  verifyKey: (key) => verifyWithGet(`${DASHSCOPE_API}/models?page_no=1&page_size=1`, { Authorization: `Bearer ${key}` }),
  generate: async (request, key) => {
    const { response, answer } = await postJson<QwenAnswer>(
      `${DASHSCOPE_API}/services/aigc/multimodal-generation/generation`,
      { Authorization: `Bearer ${key}` },
      {
        model: 'qwen-image-2.0',
        input: { messages: [{ role: 'user', content: [{ text: request.prompt }] }] },
        parameters: {
          size: byShape(request.size, '1024*1024', '1024*1536'),
          n: 1,
          seed: request.seed,
          negative_prompt: request.negativePrompt.slice(0, QWEN_NEGATIVE_MAX),
          watermark: false,
        },
      },
    );
    const imageUrl = answer.output?.choices?.[0]?.message?.content?.find((part) => !!part.image)?.image;
    if (response.ok && imageUrl) return download(imageUrl, GENERATE_TIMEOUT_MS);
    if (response.ok) throw new ProviderError('It returned no image.');
    throw failFromAnswer(response, answer, ['Arrearage']);
  },
};

// ------------------------------------------------------------------- Seedream

const ARK_URL = 'https://ark.ap-southeast.bytepluses.com/api/v3/images/generations';

type SeedreamAnswer = { data?: { b64_json?: string; url?: string }[] };

/** ByteDance's Seedream 5.0 on BytePlus ModelArk. Synchronous, base64. */
const seedream: ConnectedAi = {
  id: 'seedream',
  name: 'Seedream',
  company: 'ByteDance (BytePlus)',
  group: 'china',
  keysPage: 'https://ai.byteplus.com/ark/region:ap-southeast-1/apiKey',
  keyPlaceholder: 'API key',
  note: 'Paid per image on your BytePlus ModelArk account.',
  setupHint: 'Activate the Seedream model in the ModelArk console before connecting.',
  hasSafeFilter: false,
  // ModelArk has no key-check endpoint: an empty request passes the key check, then is refused for its content.
  verifyKey: (key) => verifyWithEmptyPost(ARK_URL, { Authorization: `Bearer ${key}` }),
  generate: async (request, key) => {
    const { response, answer } = await postJson<SeedreamAnswer>(
      ARK_URL,
      { Authorization: `Bearer ${key}` },
      {
        model: 'seedream-5-0-260128',
        prompt: withAvoid(request),
        size: byShape(request.size, '1024x1024', '1024x1536'),
        response_format: 'b64_json',
        output_format: 'jpeg',
        watermark: false,
      },
    );
    const image = answer.data?.[0];
    if (response.ok && image?.b64_json) return fromBase64Image(image.b64_json, ARK_URL);
    if (response.ok && image?.url) return download(image.url, GENERATE_TIMEOUT_MS);
    if (hasCode(answer, ['ModelNotOpen'])) throw new ProviderError('Seedream is not activated. Activate it in the BytePlus ModelArk console.');
    throw failFromAnswer(response, answer, ['AccountOverdueError']);
  },
};

// ---------------------------------------------------------------------- Zhipu

const ZHIPU_URL = 'https://api.z.ai/api/paas/v4/images/generations';

type ZhipuAnswer = { data?: { url?: string }[] };

/** Zhipu's GLM-Image on z.ai. Synchronous, a link. Always square: taller sizes may be refused. */
const zhipu: ConnectedAi = {
  id: 'zhipu',
  name: 'Zhipu',
  company: 'Z.ai (Zhipu AI)',
  group: 'china',
  keysPage: 'https://z.ai/manage-apikey/apikey-list',
  keyPlaceholder: 'API key',
  note: 'Paid per image from the balance of your Z.ai account.',
  hasSafeFilter: false,
  // Z.ai has no key-check endpoint: an empty request passes the key check, then is refused for its content.
  verifyKey: (key) => verifyWithEmptyPost(ZHIPU_URL, { Authorization: `Bearer ${key}` }),
  generate: async (request, key) => {
    const { response, answer } = await postJson<ZhipuAnswer>(ZHIPU_URL, { Authorization: `Bearer ${key}` }, { model: 'glm-image', prompt: withAvoid(request), size: '1280x1280' });
    const imageUrl = answer.data?.[0]?.url;
    if (response.ok && imageUrl) return download(imageUrl, GENERATE_TIMEOUT_MS);
    if (response.ok) throw new ProviderError('It returned no image.');
    throw failFromAnswer(response, answer);
  },
};

// ----------------------------------------------------------------------- Grok

type GrokAnswer = { data?: { b64_json?: string }[] };

/** xAI's Grok Imagine. Synchronous, base64. xAI answers a bad key with 400 and a text, read by `verifyWithProbe`. */
const grok: ConnectedAi = {
  id: 'grok',
  name: 'Grok',
  company: 'xAI',
  group: 'others',
  keysPage: 'https://console.x.ai',
  keyPlaceholder: 'xai-...',
  note: 'About $0.04 per image, from credits on your xAI account.',
  hasSafeFilter: false,
  verifyKey: (key) => verifyWithGet('https://api.x.ai/v1/api-key', { Authorization: `Bearer ${key}` }),
  generate: async (request, key) => {
    const url = 'https://api.x.ai/v1/images/generations';
    const { response, answer } = await postJson<GrokAnswer>(
      url,
      { Authorization: `Bearer ${key}` },
      { model: 'grok-imagine-image-2.0', prompt: withAvoid(request), n: 1, aspect_ratio: aspectOf(request.size), resolution: '1k', response_format: 'b64_json' },
    );
    const image = answer.data?.[0]?.b64_json;
    if (response.ok && image) return fromBase64Image(image, url);
    throw failFromAnswer(response, answer);
  },
};

// ----------------------------------------------------------------------- Krea

const KREA_API = 'https://api.krea.ai';
const KREA_FAILED = ['failed', 'cancelled'];

type KreaSubmit = { job_id?: string };
type KreaJob = { status?: string; result?: { urls?: string[] } };

/** Krea 2 (medium): a job to poll. */
const krea: ConnectedAi = {
  id: 'krea',
  name: 'Krea',
  company: 'Krea',
  group: 'others',
  keysPage: 'https://www.krea.ai/app/api/tokens',
  keyPlaceholder: 'API token',
  note: 'About $0.03 per image, from compute units on your Krea account.',
  setupHint: 'API access must be turned on for your Krea workspace.',
  hasSafeFilter: false,
  // Krea has no key-check endpoint: a made-up job id passes the key check, then is not found.
  verifyKey: (key) =>
    verifyWithProbe(`${KREA_API}/jobs/00000000-0000-0000-0000-000000000000`, { headers: { Authorization: `Bearer ${key}`, Accept: 'application/json' } }, [400, 404]),
  generate: async (request, key) => {
    const headers = { Authorization: `Bearer ${key}`, Accept: 'application/json' };
    const { response, answer } = await postJson<KreaSubmit>(`${KREA_API}/generate/image/krea/krea-2/medium`, headers, {
      prompt: withAvoid(request),
      aspect_ratio: aspectOf(request.size),
      seed: request.seed,
    });
    if (!response.ok || !answer.job_id) throw failFromAnswer(response, answer);
    return pollForImage<KreaJob>(`${KREA_API}/jobs/${answer.job_id}`, headers, ({ status, result }) => {
      if (status && KREA_FAILED.includes(status)) throw new ProviderError('It could not paint this image.');
      return status === 'completed' ? result?.urls?.[0] : undefined;
    });
  },
};

// -------------------------------------------------------------------- Picsart

const PICSART_URL = 'https://api.picsart.com/workflows/v1/models/execute';

type PicsartResult = { url?: string; items?: { url?: string }[] };
type PicsartAnswer = { result?: PicsartResult; response?: { result?: PicsartResult } };

/** OpenAI's image model through Picsart's workflow API. Synchronous, a link. */
const picsart: ConnectedAi = {
  id: 'picsart',
  name: 'Picsart',
  company: 'Picsart',
  group: 'others',
  keysPage: 'https://picsart.com/api-platform/dashboard/api-keys',
  keyPlaceholder: 'API key',
  note: 'Paid per image from the credits of your Picsart API plan.',
  hasSafeFilter: false,
  // Picsart has no key-check endpoint: an empty request passes the key check, then is refused for its content.
  verifyKey: (key) => verifyWithEmptyPost(PICSART_URL, { Authorization: `Bearer ${key}` }),
  generate: async (request, key) => {
    const { response, answer } = await postJson<PicsartAnswer>(
      PICSART_URL,
      { Authorization: `Bearer ${key}` },
      { params: { model: 'gpt-image-2', params: { prompt: withAvoid(request), aspectRatio: aspectOf(request.size), quality: 'low', outputFormat: 'jpeg' } } },
    );
    // Inferred: the docs write the link as `response.result.url`, so both the top level and a `response` wrapper are read.
    const result = answer.result ?? answer.response?.result;
    const imageUrl = result?.url ?? result?.items?.[0]?.url;
    if (response.ok && imageUrl) return download(imageUrl, GENERATE_TIMEOUT_MS);
    if (response.ok) throw new ProviderError('It returned no image.');
    throw failFromAnswer(response, answer);
  },
};

// ------------------------------------------------------------------ Photoroom

const PHOTOROOM_API = 'https://image-api.photoroom.com/v2';

/** Photoroom's image-from-prompt. A multipart form, answered with the image bytes. */
const photoroom: ConnectedAi = {
  id: 'photoroom',
  name: 'Photoroom',
  company: 'Photoroom',
  group: 'others',
  keysPage: 'https://app.photoroom.com/api-dashboard',
  keyPlaceholder: 'API key',
  note: '$0.10 per image on the Photoroom API Plus plan.',
  setupHint: 'Pictures from text need the Plus API plan ($0.10 per image).',
  hasSafeFilter: false,
  verifyKey: (key) => verifyWithGet(`${PHOTOROOM_API}/account`, { 'x-api-key': key }),
  generate: async (request, key) => {
    const url = `${PHOTOROOM_API}/edit`;
    const response = await postForm(
      url,
      { 'x-api-key': key },
      {
        'imageFromPrompt.prompt': withAvoid(request),
        'removeBackground': 'false',
        'imageFromPrompt.size': byShape(request.size, 'SQUARE_HD', 'PORTRAIT_4_3'),
        'imageFromPrompt.seed': String(request.seed),
      },
    );
    const contentType = response.headers.get('content-type') ?? '';
    if (response.ok && contentType.startsWith('image/')) return { bytes: await response.arrayBuffer(), extension: extensionOf(contentType), url };
    throw failFromAnswer(response, await readJson<unknown>(response));
  },
};

// -------------------------------------------------------------------- Freepik

const MYSTIC_API = 'https://api.magnific.com/v1/ai/mystic';

type MysticSubmit = { data?: { task_id?: string } };
type MysticTask = { data?: { status?: string; generated?: string[] } };

/** Freepik's Mystic model, now sold as Magnific. A job to poll; the link lasts 30 minutes. */
const freepik: ConnectedAi = {
  id: 'freepik',
  name: 'Freepik',
  company: 'Magnific (formerly Freepik API)',
  group: 'others',
  keysPage: 'https://www.magnific.com/user/organization/api-keys',
  keyPlaceholder: 'API key',
  note: 'Paid per image from the credits of a paid Magnific plan.',
  setupHint: 'The API needs a paid Magnific plan.',
  hasSafeFilter: false,
  // Magnific has no key-check endpoint: a made-up task id passes the key check, then is not found.
  verifyKey: (key) => verifyWithProbe(`${MYSTIC_API}/00000000-0000-0000-0000-000000000000`, { headers: { 'x-magnific-api-key': key } }, [400, 404]),
  generate: async (request, key) => {
    const headers = { 'x-magnific-api-key': key };
    const { response, answer } = await postJson<MysticSubmit>(MYSTIC_API, headers, {
      prompt: withAvoid(request),
      aspect_ratio: byShape(request.size, 'square_1_1', 'traditional_3_4'),
      resolution: '1k',
    });
    const taskId = answer.data?.task_id;
    if (!response.ok || !taskId) throw failFromAnswer(response, answer);
    return pollForImage<MysticTask>(`${MYSTIC_API}/${taskId}`, headers, ({ data }) => {
      if (data?.status === 'FAILED') throw new ProviderError('It could not paint this image.');
      return data?.status === 'COMPLETED' ? data.generated?.[0] : undefined;
    });
  },
};

// --------------------------------------------------------------------- Runway

const RUNWAY_API = 'https://api.dev.runwayml.com/v1';
/** Runway refuses a longer prompt. */
const RUNWAY_PROMPT_MAX = 1000;
const RUNWAY_FAILED = ['FAILED', 'CANCELLED'];
const RUNWAY_VERSION = '2024-11-06';

type RunwaySubmit = { id?: string };
type RunwayTask = { status?: string; output?: string[]; failure?: string };

/** Runway's Gen-4 Image: a job to poll. */
const runway: ConnectedAi = {
  id: 'runway',
  name: 'Runway',
  company: 'Runway',
  group: 'others',
  keysPage: 'https://dev.runwayml.com',
  keyPlaceholder: 'key_...',
  note: 'About $0.05 per image, from credits on your Runway developer account.',
  hasSafeFilter: true,
  verifyKey: (key) => verifyWithGet(`${RUNWAY_API}/organization`, { 'Authorization': `Bearer ${key}`, 'X-Runway-Version': RUNWAY_VERSION }),
  generate: async (request, key) => {
    const headers = { 'Authorization': `Bearer ${key}`, 'X-Runway-Version': RUNWAY_VERSION };
    const { response, answer } = await postJson<RunwaySubmit>(`${RUNWAY_API}/text_to_image`, headers, {
      model: 'gen4_image',
      promptText: withAvoid(request).slice(0, RUNWAY_PROMPT_MAX),
      ratio: byShape(request.size, '1024:1024', '1080:1920'),
      seed: request.seed,
    });
    if (!response.ok || !answer.id) throw failFromAnswer(response, answer);
    return pollForImage<RunwayTask>(`${RUNWAY_API}/tasks/${answer.id}`, headers, ({ status, output, failure }) => {
      if (status && RUNWAY_FAILED.includes(status)) throw new ProviderError(failure ?? 'It could not paint this image.');
      return status === 'SUCCEEDED' ? output?.[0] : undefined;
    });
  },
};

// ------------------------------------------------------------------ Registry

/** Every AI that can be connected, in the order of the connect list. */
export const CONNECTED_AIS: readonly ConnectedAi[] = [
  chatGpt,
  gemini,
  stability,
  fluxPro,
  ideogram,
  leonardo,
  recraft,
  qwen,
  seedream,
  zhipu,
  grok,
  krea,
  picsart,
  photoroom,
  freepik,
  runway,
];

/** The connected AIs of each group, in the order of the connect list. */
export const CONNECTED_AI_GROUPS: readonly { group: ConnectedAi['group']; title: string; ais: readonly ConnectedAi[] }[] = [
  { group: 'popular', title: 'Popular', ais: CONNECTED_AIS.filter((ai) => ai.group === 'popular') },
  { group: 'china', title: 'China', ais: CONNECTED_AIS.filter((ai) => ai.group === 'china') },
  { group: 'others', title: 'Others', ais: CONNECTED_AIS.filter((ai) => ai.group === 'others') },
];

/** Famous image apps that cannot be connected with a personal key, and why. Shown so the learner knows. */
export const NOT_CONNECTABLE: readonly { name: string; reason: string }[] = [
  { name: 'Midjourney', reason: 'No API. Its terms forbid apps that use it.' },
  { name: 'Adobe Firefly', reason: 'Its API is for companies with an Adobe contract.' },
  { name: 'Canva', reason: 'Its image API is a preview that needs a company server.' },
  { name: 'DALL·E', reason: 'Retired by OpenAI in May 2026. ChatGPT replaces it.' },
  { name: 'Remini', reason: 'Its API was discontinued.' },
  { name: 'Lensa', reason: 'No public API.' },
  { name: 'Pixlr', reason: 'No API to create pictures.' },
];

export const connectedAiById = (id: string): ConnectedAi | undefined => CONNECTED_AIS.find((ai) => ai.id === id);

// ---------------------------------------------------------------- Key storage

const keyName = (id: string): string => `dunkey.ai-key.${id}`;
/** Where the OpenAI key was kept before several AIs could be connected. */
const LEGACY_OPENAI_KEY = 'dunkey.openai-api-key';

export const getAiKey = (id: string): Promise<string | null> => SecureStore.getItemAsync(keyName(id)).catch(() => null);

export const saveAiKey = (id: string, key: string): Promise<void> => SecureStore.setItemAsync(keyName(id), key.trim());

export const removeAiKey = (id: string): Promise<void> => SecureStore.deleteItemAsync(keyName(id)).catch(() => undefined);

export const removeAllAiKeys = async (): Promise<void> => {
  await Promise.all([...CONNECTED_AIS.map((ai) => removeAiKey(ai.id)), SecureStore.deleteItemAsync(LEGACY_OPENAI_KEY).catch(() => undefined)]);
};

/** Moves a key saved by an older version of the app to its new name. Safe to run at every launch. */
export const migrateLegacyAiKeys = async (): Promise<void> => {
  const legacy = await SecureStore.getItemAsync(LEGACY_OPENAI_KEY).catch(() => null);
  if (!legacy) return;
  if (!(await getAiKey('chatgpt'))) await saveAiKey('chatgpt', legacy);
  await SecureStore.deleteItemAsync(LEGACY_OPENAI_KEY).catch(() => undefined);
};

// ------------------------------------------------------------ As providers

/** Each connected AI as a link of the chain: skipped until the learner connects it. */
export const CONNECTED_AI_PROVIDERS: readonly ImageProvider[] = CONNECTED_AIS.map((ai) => ({
  id: ai.id,
  name: ai.name,
  note: ai.note,
  hasSafeFilter: ai.hasSafeFilter,
  isAvailable: () => useSettingsStore.getState().connectedAiIds.includes(ai.id),
  generate: async (request) => {
    const key = await getAiKey(ai.id);
    if (!key) throw new ProviderError('It is not connected. Add your key in Profile > Connect an AI.');
    return ai.generate(request, key);
  },
}));
