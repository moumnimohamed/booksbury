import { Query } from 'appwrite';

/** Fetch one collection at a time, including legacy unassigned rows in Default. */
export async function readCollectionRows<T extends { $id: string }>(
  collectionId: string,
  defaultCollectionId: string,
  page: (queries: string[]) => Promise<{ rows: T[] }>,
): Promise<T[]> {
  const result: T[] = [];
  const limit = 100;
  const filter = collectionId === defaultCollectionId
    ? Query.isNull('collectionId')
    : Query.equal('collectionId', collectionId);
  for (;;) {
    const cursor = result.at(-1)?.$id;
    const { rows } = await page([filter, Query.orderDesc('createdAt'), Query.limit(limit),
      ...(cursor ? [Query.cursorAfter(cursor)] : [])]);
    result.push(...rows);
    if (rows.length < limit) return result;
  }
}
