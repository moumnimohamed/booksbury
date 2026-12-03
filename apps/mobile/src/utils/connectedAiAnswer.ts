/**
 * Reading the answers of the image AIs connected with the learner's own key
 * (src/services/cover/connectedAis.ts). Each company shapes its JSON its own
 * way; these helpers find the message, the error code and the image in it.
 * Pure logic, so it can be tested without any network.
 */

type Size = { width: number; height: number };

/** `square` for a card picture, `tall` for a book cover (taller than wide). */
export const byShape = <T>({ width, height }: Size, square: T, tall: T): T => (height > width ? tall : square);

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

const stringAt = (value: unknown, key: string): string | undefined => {
  if (!isRecord(value)) return undefined;
  const found = value[key];
  return typeof found === 'string' && found.trim() ? found : undefined;
};

/** Some APIs (Google's) answer an error as a one-item array. */
const unwrap = (answer: unknown): unknown => (Array.isArray(answer) ? answer[0] : answer);

/** The human message of an error answer, wherever the company puts it. */
export const messageOf = (answer: unknown): string | undefined => {
  const root = unwrap(answer);
  if (!isRecord(root)) return undefined;
  const { error, errors } = root;
  const firstError = Array.isArray(errors) ? errors[0] : undefined;
  return (
    stringAt(error, 'message') ??
    stringAt(root, 'error') ??
    stringAt(root, 'message') ??
    stringAt(root, 'msg') ??
    stringAt(root, 'detail') ??
    stringAt(root, 'reject_reason') ??
    (typeof firstError === 'string' ? firstError : stringAt(firstError, 'message'))
  );
};

/** `true` when one of the error codes of the answer is in `codes` (any case). */
export const hasCode = (answer: unknown, codes: readonly string[]): boolean => {
  const root = unwrap(answer);
  if (!isRecord(root)) return false;
  const wanted = codes.map((code) => code.toLowerCase());
  const found = [root, root.error].flatMap((place) => ['code', 'type', 'status', 'name', 'reason'].map((key) => stringAt(place, key)));
  return found.some((code) => !!code && wanted.includes(code.toLowerCase()));
};

const KEY_REFUSAL =
  /(invalid|incorrect|not valid|wrong)[\s_-]*api[\s_-]?key|api[\s_-]?key[\s_-]*(invalid|is invalid|not valid|incorrect)|not authenticated/i;

/**
 * `true` when an error text says the key itself was refused. Most APIs answer
 * a bad key with 401, but Google and xAI answer 400 and Black Forest Labs 403
 * or 422, with the reason only in the text.
 */
export const isKeyRefusal = (text: string | undefined): boolean => !!text && KEY_REFUSAL.test(text);

const QUOTA_EXHAUSTED = /free tier|limit:\s*0\b|exceeded your current quota|check your plan and billing|upgrade your (tier|plan)|billing/i;

/**
 * `true` when an error text says the account cannot pay for images, even
 * though it came as 429 "too many requests". Google does this when billing is
 * off: its image models allow 0 pictures a day on the free tier. Waiting will
 * not help, so this is not treated as busy.
 */
export const isQuotaExhausted = (text: string | undefined): boolean => !!text && QUOTA_EXHAUSTED.test(text);

export type ImageBlock = { data: string; mimeType: string | undefined };

/**
 * The first image block in an answer: an object with `type: "image"` and a
 * base64 `data` string, searched depth first, or a top-level
 * `output_image.data`.
 */
export const findImageBlock = (answer: unknown): ImageBlock | undefined => {
  const top = isRecord(answer) ? answer.output_image : undefined;
  const topData = stringAt(top, 'data');
  if (topData) return { data: topData, mimeType: stringAt(top, 'mime_type') };

  const visit = (value: unknown, depth: number): ImageBlock | undefined => {
    if (depth > 8) return undefined;
    if (Array.isArray(value)) {
      for (const item of value) {
        const found = visit(item, depth + 1);
        if (found) return found;
      }
      return undefined;
    }
    if (!isRecord(value)) return undefined;
    const data = stringAt(value, 'data');
    if (value.type === 'image' && data) return { data, mimeType: stringAt(value, 'mime_type') ?? stringAt(value, 'mimeType') };
    for (const child of Object.values(value)) {
      const found = visit(child, depth + 1);
      if (found) return found;
    }
    return undefined;
  };
  return visit(answer, 0);
};

/** The file type of image bytes, read from their first bytes. JPEG when unknown. */
export const imageExtensionOf = (buffer: ArrayBuffer): 'jpg' | 'png' | 'webp' => {
  const bytes = new Uint8Array(buffer.slice(0, 12));
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'png';
  const tag = (from: number): string => String.fromCharCode(...bytes.slice(from, from + 4));
  if (tag(0) === 'RIFF' && tag(8) === 'WEBP') return 'webp';
  return 'jpg';
};

/** `true` when `url` is an https link on `domain` or one of its subdomains. */
export const isHttpsOn = (url: string, domain: string): boolean => {
  const match = /^https:\/\/([^/?#:@]+)(?::\d+)?(?:[/?#]|$)/i.exec(url);
  if (!match) return false;
  const host = match[1].toLowerCase();
  return host === domain || host.endsWith(`.${domain}`);
};
