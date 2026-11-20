import { useRouter } from 'expo-router';

import { playerService } from '@/services/audio/playerService';
import type { Audiobook } from '@/types/audiobook';

/**
 * Starts a book and opens the full-screen player. A book without audio sends
 * the user to the place where audio is attached instead.
 */
export function usePlayBook() {
  const router = useRouter();

  return (book: Audiobook, positionSec?: number): void => {
    if (!book.audioSource) {
      router.push({ pathname: '/book/[id]', params: { id: book.id, tab: 'audio' } });
      return;
    }
    void playerService.open(book.id, { autoplay: true, positionSec });
    router.push('/player');
  };
}
