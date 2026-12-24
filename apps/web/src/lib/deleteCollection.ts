const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Keep the collection row until every card is gone, so a failed delete can resume. */
export async function deleteCollectionCards<T>(
  cards: readonly T[],
  removeCard: (card: T) => Promise<void>,
  removeCollection: () => Promise<void>,
  onProgress: (done: number, total: number) => void,
  options: { intervalMs?: number; rateLimitWaitMs?: number } = {},
) {
  onProgress(0, cards.length);
  for (const [index, card] of cards.entries()) {
    for (let attempt = 0; ; attempt += 1) {
      try { await removeCard(card); break; }
      catch (error) {
        if (Number((error as { code?: unknown } | null)?.code) !== 429 || attempt >= 3) throw error;
        await wait(options.rateLimitWaitMs ?? 60_000);
      }
    }
    onProgress(index + 1, cards.length);
    if (index < cards.length - 1) await wait(options.intervalMs ?? 650);
  }
  await removeCollection();
}
