import { useTranslation } from 'react-i18next';

import { playerService } from '@/services/audio/playerService';
import { useAudioDownloadStore } from '@/store/audioDownloadStore';
import { useLibraryStore } from '@/store/libraryStore';
import { useProgressStore } from '@/store/progressStore';
import { useTranscriptStore } from '@/store/transcriptStore';
import type { Audiobook } from '@/types/audiobook';
import { confirmDestructive } from '@/utils/confirm';

/**
 * Deletes a book after confirmation: stops it if it is playing, then removes
 * its progress, its attached audio file, its transcript, its cover and the
 * book itself. A running audio download is cancelled.
 * Resolves to `true` when the book was deleted.
 */
export const useDeleteBook = () => {
  const { t } = useTranslation();

  return async (book: Pick<Audiobook, 'id' | 'title'>): Promise<boolean> => {
    const confirmed = await confirmDestructive({
      title: t('book.deleteConfirmTitle'),
      message: t('book.deleteConfirmMessage', { title: book.title }),
      confirmLabel: t('common.delete'),
    });
    if (!confirmed) return false;

    useAudioDownloadStore.getState().cancel(book.id);
    await playerService.stopIfPlaying(book.id);
    useTranscriptStore.getState().remove(book.id);
    await useProgressStore.getState().removeProgress(book.id);
    await useLibraryStore.getState().removeBook(book.id);
    return true;
  };
};
