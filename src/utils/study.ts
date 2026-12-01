import type { Flashcard } from '../types/flashcard';

const RANK: Record<'learning' | 'new' | 'known', number> = { learning: 0, new: 1, known: 2 };

const rankOf = (card: Pick<Flashcard, 'status'>): number => RANK[card.status ?? 'new'];

/**
 * Order of a study session: cards still being learned first, then new ones,
 * then the ones already known. Within a group, the card seen longest ago
 * comes first, so every card gets its turn.
 */
export function studyOrder(cards: Pick<Flashcard, 'id' | 'status' | 'reviewedAt' | 'createdAt'>[]): string[] {
  return [...cards]
    .sort((a, b) => rankOf(a) - rankOf(b) || (a.reviewedAt ?? a.createdAt) - (b.reviewedAt ?? b.createdAt))
    .map((card) => card.id);
}

/** How many cards are in each state, for the Library header. */
export function studyCounts(cards: Pick<Flashcard, 'status'>[]): { known: number; learning: number; fresh: number } {
  let known = 0;
  let learning = 0;
  for (const card of cards) {
    if (card.status === 'known') known += 1;
    else if (card.status === 'learning') learning += 1;
  }
  return { known, learning, fresh: cards.length - known - learning };
}
