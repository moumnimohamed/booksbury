import { useTranslation } from 'react-i18next';

import { readAloudService } from '@/services/speech/readAloudService';
import { useTextBookStore } from '@/store/textBookStore';
import type { TextBook } from '@/types/textBook';
import { confirmDestructive } from '@/utils/confirm';

/**
 * Deletes a text book after confirmation: stops reading it aloud if it is
 * being read, then removes it with its chapter files and reading position.
 * Resolves to `true` when the book was deleted.
 */
export const useDeleteTextBook = () => {
  const { t } = useTranslation();

  return async (book: Pick<TextBook, 'id' | 'title'>): Promise<boolean> => {
    const isConfirmed = await confirmDestructive({
      title: t('readAloud.deleteConfirmTitle'),
      message: t('readAloud.deleteConfirmMessage', { title: book.title }),
      confirmLabel: t('common.delete'),
    });
    if (!isConfirmed) return false;

    await readAloudService.stopIfReading(book.id);
    useTextBookStore.getState().removeBook(book.id);
    return true;
  };
};
