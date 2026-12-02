import { useAudioDownloadStore } from '@/store/audioDownloadStore';
import { useLibraryStore } from '@/store/libraryStore';
import { useTranscriptStore } from '@/store/transcriptStore';

/** Drops what an import produced (download, staged audio, text) when the user leaves without saving. */
export const abandonImport = (bookId: string): void => {
  if (useLibraryStore.getState().books[bookId]) return;
  useAudioDownloadStore.getState().cancel(bookId);
  useAudioDownloadStore.getState().discardStaged(bookId);
  useTranscriptStore.getState().forget(bookId);
};
