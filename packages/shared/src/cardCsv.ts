import { parse } from 'csv-parse/browser/esm/sync';
import { MAX_CARD_TEXT } from './schema.ts';

export const MAX_CSV_BYTES = 1024 * 1024;
export const MAX_CSV_CARDS = 2000;
export type CsvCard = { text: string; translation: string };
export type CsvIssue = 'empty' | 'format' | 'length' | 'limit' | 'missing';

export class CsvError extends Error {
  readonly issue: CsvIssue;
  readonly row: number;

  constructor(issue: CsvIssue, row = 1) {
    super(issue);
    this.issue = issue;
    this.row = row;
  }
}

const fronts = new Set(['text', 'front', 'term', 'word', 'question']);
const backs = new Set(['translation', 'back', 'definition', 'meaning', 'answer']);

/** Read one collection at a time. Validate the entire file before the first write. */
export function parseCardCsv(input: string): CsvCard[] {
  if (input.length > MAX_CSV_BYTES) throw new CsvError('limit');
  if (input.includes('\0') || input.includes('\uFFFD')) throw new CsvError('format');
  const content = input.replace(/^\uFEFF/, '').trim();
  if (!content) throw new CsvError('empty');
  // Detect the separator outside quoted fields, including quoted multiline fronts.
  const first = content.match(/^(?:"(?:[^"]|"")*"|[^",;\t\r\n])*/)?.[0] ?? '';
  const delimiter = content[first.length] || ',';
  let rows: string[][];
  try {
    rows = parse(content, {
      delimiter: [';', '\t'].includes(delimiter) ? delimiter : ',',
      skip_empty_lines: true, trim: true, relax_column_count: true, to: MAX_CSV_CARDS + 2,
    });
  } catch (error) {
    throw new CsvError('format', (error as { lines?: number }).lines || 1);
  }
  const header = rows[0]?.map((field) => field.trim().toLowerCase()) ?? [];
  const frontIndex = header.findIndex((field) => fronts.has(field));
  const backIndex = header.findIndex((field) => backs.has(field));
  const hasHeader = frontIndex !== -1 && backIndex !== -1 && frontIndex !== backIndex;
  const cards: CsvCard[] = [];
  for (let index = hasHeader ? 1 : 0; index < rows.length; index++) {
    const fields = rows[index]!;
    if (fields.length !== (hasHeader ? header.length : 2)) throw new CsvError('format', index + 1);
    const text = fields[hasHeader ? frontIndex : 0]!.trim();
    const translation = fields[hasHeader ? backIndex : 1]!.trim();
    if (!text) throw new CsvError('missing', index + 1);
    if (Math.max(text.length, translation.length) > MAX_CARD_TEXT) throw new CsvError('length', index + 1);
    cards.push({ text, translation });
    if (cards.length > MAX_CSV_CARDS) throw new CsvError('limit');
  }
  if (!cards.length) throw new CsvError('empty');
  return cards;
}

/** Arabic backs should be stored under Arabic even when app preferences differ. */
export function csvTranslationLanguage(rows: readonly CsvCard[], preferred: string): string {
  const sample = rows.slice(0, 20).map((row) => row.translation).join('');
  return /[\u0600-\u06ff]/u.test(sample) ? 'ar' : preferred;
}

/** Only count duplicates in the destination collection and chosen translation language. */
export function planImport(rows: readonly CsvCard[], existing: readonly CsvCard[]) {
  const key = (row: CsvCard) => JSON.stringify([row.text.trim(), row.translation.trim()]);
  const seen = new Set(existing.map(key));
  const fresh = rows.filter((row) => {
    const value = key(row);
    if (seen.has(value)) return false;
    seen.add(value);
    return true;
  });
  return { fresh, skipped: rows.length - fresh.length };
}

/** Stop on the first failed save. Both clients retain confirmed rows for a safe retry. */
export async function importCards<T>(
  rows: readonly CsvCard[],
  save: (row: CsvCard) => Promise<T>,
  progress: (completed: number) => void,
) {
  const saved: T[] = [];
  for (const row of rows) {
    try {
      saved.push(await save(row));
    } catch (error) {
      return { saved, error };
    }
    progress(saved.length);
  }
  return { saved, error: null };
}
