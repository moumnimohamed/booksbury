/**
 * Trying several image services in turn: when one fails, the next one is
 * called, until one paints the image or all of them failed. Pure logic, so
 * it can be tested without any service (see src/services/cover/).
 */

/** Why one service did not deliver. */
export type ChainFailure = {
  providerId: string;
  /** Its name, for the learner. */
  provider: string;
  message: string;
  /** Seconds the service asked to wait before the next image, when it said so. */
  retryAfterSec: number | null;
  /** `true` when the service could not be reached at all (no network). */
  isOffline: boolean;
  /** What the AI itself answered (its status and error text), when it said something. Shown after `message`. */
  aiAnswer?: string | null;
};

/** Every service of the chain failed. */
export class ChainError extends Error {
  readonly failures: ChainFailure[];

  constructor(failures: ChainFailure[]) {
    super(failures.map((failure) => `${failure.provider}: ${failure.message}`).join(' | '));
    this.name = 'ChainError';
    this.failures = failures;
  }

  /** The shortest wait any service asked for, or `null` when none gave one. */
  get retryAfterSec(): number | null {
    const waits = this.failures.map((failure) => failure.retryAfterSec).filter((seconds): seconds is number => seconds !== null);
    return waits.length > 0 ? Math.min(...waits) : null;
  }

  /** `true` when no service could even be reached: the phone is offline. */
  get isOffline(): boolean {
    return this.failures.length > 0 && this.failures.every((failure) => failure.isOffline);
  }
}

/** The providers starting at `startIndex`, then wrapping around to the ones before it. */
export const rotate = <T>(providers: readonly T[], startIndex: number): T[] => {
  if (providers.length === 0) return [];
  const start = ((startIndex % providers.length) + providers.length) % providers.length;
  return [...providers.slice(start), ...providers.slice(0, start)];
};

type Named = { id: string; name: string };

/**
 * The providers in the order the learner saved (a list of ids). Providers
 * missing from the saved list (added in a newer version of the app) keep
 * their default place after the saved ones, and ids of providers that no
 * longer exist are ignored.
 */
export const orderByIds = <T extends { id: string }>(providers: readonly T[], savedIds: readonly string[]): T[] => {
  const saved = savedIds.map((id) => providers.find((provider) => provider.id === id)).filter((provider): provider is T => !!provider);
  const rest = providers.filter((provider) => !saved.includes(provider));
  return [...saved, ...rest];
};

/**
 * The saved AI order with `ids` first, in their given order, then the rest as
 * saved. An AI the learner connects (and pays for) is tried before the free
 * ones. `orderByIds` adds the AIs missing from the list after these.
 */
export const withFirst = (savedIds: readonly string[], ids: readonly string[]): string[] => [
  ...ids,
  ...savedIds.filter((id) => !ids.includes(id)),
];

/** A copy of `items` where the item at `index` moved by `step` places (-1 up, +1 down). Out of range: unchanged. */
export const moveItem = <T>(items: readonly T[], index: number, step: number): T[] => {
  const target = index + step;
  if (index < 0 || index >= items.length || target < 0 || target >= items.length) return [...items];
  const next = [...items];
  const [moved] = next.splice(index, 1);
  next.splice(target, 0, moved);
  return next;
};

/**
 * Like `moveItem`, in a list where only some items are shown: the shown item
 * at `shownIndex` (its place among the shown ones) swaps with the next shown
 * item in the direction of `step`. Hidden items keep their places.
 */
export const moveAmongShown = <T>(items: readonly T[], isShown: (item: T) => boolean, shownIndex: number, step: number): T[] => {
  const moved = moveItem(items.filter(isShown), shownIndex, step);
  let nextShown = 0;
  return items.map((item) => {
    if (!isShown(item)) return item;
    nextShown += 1;
    return moved[nextShown - 1];
  });
};

/**
 * Calls `attempt` on each provider in turn, starting with the one at
 * `startIndex`, and returns the first result with the index of the provider
 * that gave it and the failures of the providers tried before it (so the
 * learner can see why their first choice was skipped). Throws a `ChainError`
 * listing every failure when none worked. `describe` turns a thrown value
 * into a failure.
 */
export const runChain = async <P extends Named, R>(
  providers: readonly P[],
  startIndex: number,
  attempt: (provider: P) => Promise<R>,
  describe: (error: unknown) => Omit<ChainFailure, 'provider' | 'providerId'>,
): Promise<{ result: R; providerIndex: number; failures: ChainFailure[] }> => {
  const failures: ChainFailure[] = [];
  for (const provider of rotate(providers, startIndex)) {
    try {
      const result = await attempt(provider);
      return { result, providerIndex: providers.indexOf(provider), failures };
    } catch (error) {
      failures.push({ providerId: provider.id, provider: provider.name, ...describe(error) });
    }
  }
  throw new ChainError(failures);
};

/**
 * One line saying why the AIs before the one that worked were skipped:
 * "FLUX.1 schnell: its free allowance is used up · Z-Image Turbo: it could
 * not paint this image". Empty when the first AI worked.
 */
export const skippedSummary = (failures: readonly ChainFailure[]): string =>
  failures
    .map(({ provider, message, aiAnswer }) => {
      const reason = message.replace(/\.$/, '');
      const answer = aiAnswer ? ` (it answered: "${shortAnswer(aiAnswer)}")` : '';
      return `${provider}: ${reason.charAt(0).toLowerCase()}${reason.slice(1)}${answer}`;
    })
    .join(' · ');

/** Longest piece of an AI's own error text shown in a toast. */
const MAX_ANSWER_LENGTH = 160;

/** An AI's error text on one line, cut to fit a toast. */
export const shortAnswer = (text: string): string => {
  const line = text.replace(/\s+/g, ' ').trim();
  return line.length > MAX_ANSWER_LENGTH ? `${line.slice(0, MAX_ANSWER_LENGTH - 1).trimEnd()}…` : line;
};

type Size = { width: number; height: number };

/**
 * Shrinks a size to fit inside `maxSide` and snaps both sides to a multiple
 * of `step`, keeping the shape as close as the grid allows. Some services
 * cap anonymous images and only accept sizes on a grid (64 pixels).
 */
export const fitSize = ({ width, height }: Size, maxSide: number, step: number): Size => {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  const snap = (side: number): number => Math.max(step, Math.floor((side * scale) / step) * step);
  return { width: snap(width), height: snap(height) };
};
