import { useRouter } from 'expo-router';

import { playerService } from '@/services/audio/playerService';
import type { Audiobook } from '@/types/audiobook';

/**
 * Starts a book and slides up the player, like Spotify. A book without audio
 * opens its page instead, which offers to attach audio.
 */
export const usePlayBook = () => {
  const router = useRouter();

  return (book: Audiobook, positionSec?: number): void => {
    if (!book.audioSource) {
      router.navigate({ pathname: '/book/[id]', params: { id: book.id } });
      return;
    }
    void playerService.open(book.id, { autoplay: true, positionSec });
    router.navigate('/player');
  };
};
