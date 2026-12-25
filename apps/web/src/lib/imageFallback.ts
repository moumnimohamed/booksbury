export type ImageFailure = { provider: string; message: string };

export class ImageProvidersFailed extends Error {
  readonly failures: ImageFailure[];
  constructor(failures: ImageFailure[]) {
    super(`All ${failures.length} image AIs failed.`);
    this.failures = failures;
  }
}

/** Each failure advances to the next available AI, including the last one. */
export async function tryImageProviders<P extends { name: string }, T>(
  providers: readonly P[],
  attempt: (provider: P) => Promise<T>,
  onAttempt: (provider: P, index: number, total: number) => void,
  onFailure?: (failure: ImageFailure) => void,
): Promise<{ result: T; failures: ImageFailure[] }> {
  const failures: ImageFailure[] = [];
  for (const [index, provider] of providers.entries()) {
    onAttempt(provider, index + 1, providers.length);
    try { return { result: await attempt(provider), failures }; }
    catch (cause) {
      const failure = { provider: provider.name, message: cause instanceof Error ? cause.message : 'Unavailable' };
      failures.push(failure);
      onFailure?.(failure);
    }
  }
  throw new ImageProvidersFailed(failures);
}
