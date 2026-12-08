import { useTranslation } from 'react-i18next';

import { playerService } from '@/services/audio/playerService';
import { requireAccount } from '@/store/authStore';
import { usePlayerStore } from '@/store/playerStore';
import { useSettingsStore } from '@/store/settingsStore';
import { PLAYBACK_RATES, type Audiobook } from '@/types/audiobook';
import { findChapterIndex } from '@/utils/chapterParser';

import { useBookProgress } from './useLibrary';

/**
 * Player state and commands for one book, whether or not it is the book
 * loaded in the player. Commands on another book load it first, so the
 * player screen works the same for every book.
 */
export const useBookPlayer = (book: Audiobook | undefined) => {
  const { t } = useTranslation();
  const bookId = book?.id ?? null;
  const isCurrent = usePlayerStore((state) => bookId !== null && state.bookId === bookId);
  const livePosition = usePlayerStore((state) => (isCurrent ? state.positionSec : null));
  const liveDuration = usePlayerStore((state) => (isCurrent ? state.durationSec : null));
  const isPlaying = usePlayerStore((state) => isCurrent && state.isPlaying);
  const isBuffering = usePlayerStore((state) => isCurrent && state.isBuffering);
  const chapterIndex = usePlayerStore((state) => (isCurrent ? state.chapterIndex : null));
  const error = usePlayerStore((state) => (isCurrent ? state.playbackError : null));
  const rate = usePlayerStore((state) => state.rate);
  const skipBackSec = useSettingsStore((state) => state.skipBackSec);
  const skipForwardSec = useSettingsStore((state) => state.skipForwardSec);
  const progress = useBookProgress(bookId);

  const savedPosition = progress && !progress.finished ? progress.positionSec : 0;
  const positionSec = livePosition ?? savedPosition;
  const durationSec = (liveDuration ?? 0) > 0 ? (liveDuration ?? 0) : (book?.durationSec ?? progress?.durationSec ?? 0);

  const load = async (positionSec?: number): Promise<void> => {
    if (book) await playerService.open(book.id, { positionSec });
  };

  return {
    isCurrent,
    positionSec,
    durationSec,
    isPlaying,
    isBuffering,
    chapterIndex: chapterIndex ?? (book ? findChapterIndex(book.chapters, positionSec) : 0),
    error,
    rate,
    skipBackSec,
    skipForwardSec,
    hasAudio: !!book?.audioSource,

    toggle: (): void => {
      if (!book) return;
      requireAccount(t('player.signInToListen'), () => {
        if (isCurrent) {
          playerService.toggle();
        } else {
          void playerService.open(book.id, { autoplay: true });
        }
      });
    },
    seekTo: async (target: number): Promise<void> => {
      if (isCurrent) {
        await playerService.seekTo(target);
      } else {
        await load(target);
      }
    },
    skipBack: async (): Promise<void> => {
      if (!isCurrent) await load();
      await playerService.skipBack();
    },
    skipForward: async (): Promise<void> => {
      if (!isCurrent) await load();
      await playerService.skipForward();
    },
    playChapter: async (index: number): Promise<void> => {
      if (!isCurrent) await load();
      await playerService.playChapter(index);
    },
    /** Moves to the next speed and wraps around after the fastest. */
    cycleRate: (): void => {
      const index = PLAYBACK_RATES.indexOf(rate);
      playerService.setRate(PLAYBACK_RATES[(index + 1) % PLAYBACK_RATES.length]);
    },
  };
};
