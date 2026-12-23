import type { CardCollection, RemoteCollection } from './schema';

// This ID is local to each library. It never needs a globally unique Appwrite row.
export const DEFAULT_COLLECTION_ID = 'default';
export const collectionIdOf = (card: { collectionId?: string | null }): string =>
  card.collectionId || DEFAULT_COLLECTION_ID;

export const collectionChoices = (collections: readonly CardCollection[], defaultName: string): CardCollection[] => [
  { id: DEFAULT_COLLECTION_ID, name: defaultName, createdAt: 0 },
  ...collections.slice().sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id)),
];

export const cleanCollectionName = (name: string) => name.trim().replace(/\s+/g, ' ');

/** Compare against the visible names, including the localized Default name. */
export function nameTaken(choices: readonly CardCollection[], name: string) {
  const key = cleanCollectionName(name).toLowerCase();
  return key === DEFAULT_COLLECTION_ID || choices.some((item) => item.name.toLowerCase() === key);
}

export function cardsInCollection<T extends { collectionId?: string | null }>(cards: readonly T[], id: string) {
  return cards.filter((card) => collectionIdOf(card) === id);
}

export function collectionCounts(cards: readonly { collectionId?: string | null }[]) {
  const counts = new Map<string, number>();
  for (const card of cards) {
    const id = collectionIdOf(card);
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return counts;
}

export async function readCollections(
  page: (limit: number, cursor?: string) => Promise<{ rows: (RemoteCollection & { $id: string })[] }>,
) {
  const collections: CardCollection[] = [];
  const limit = 100;
  for (;;) {
    const { rows } = await page(limit, collections.at(-1)?.id);
    collections.push(...rows.map(({ $id, name, createdAt }) => ({ id: $id, name, createdAt })));
    if (rows.length < limit) return collections;
  }
}
