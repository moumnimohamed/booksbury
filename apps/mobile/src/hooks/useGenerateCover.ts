import { useLibraryStore } from '@/store/libraryStore';

/**
 * Generates a cover for a book from its title. The store shows a toast
 * naming the service that painted it, or saying why none could.
 */
export const useGenerateCover = (): ((bookId: string) => void) => {
  const generateCover = useLibraryStore((state) => state.generateCover);
  return (bookId: string): void => void generateCover(bookId);
};
