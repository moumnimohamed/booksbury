import Clock from 'lucide-react-native/icons/clock';

import { useLibraryStore } from '@/store/libraryStore';
import { showToast } from '@/store/toastStore';

/**
 * Generates a cover for a book from its title. When the image service
 * refuses (the free limit is one image every 45 seconds), a calm toast says
 * so: it is a wait, not an error.
 */
export const useGenerateCover = (): ((bookId: string) => void) => {
  const generateCover = useLibraryStore((state) => state.generateCover);

  return (bookId: string): void => {
    void generateCover(bookId).then((coverError) => {
      if (coverError) showToast(coverError, { icon: Clock });
    });
  };
};
