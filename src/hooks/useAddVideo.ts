import { useRouter } from 'expo-router';

import { bookIdForVideo, importService } from '@/services/import/importService';
import { useLibraryStore } from '@/store/libraryStore';
import type { VideoMetadata } from '@/types/youtube';

/**
 * Adds a video to the library as an audiobook (or opens it when it is already
 * there) and takes the user to its page, where the audio is attached.
 */
export function useAddVideo() {
  const router = useRouter();

  const isInLibrary = (videoId: string): boolean =>
    bookIdForVideo(videoId) in useLibraryStore.getState().books;

  const addVideo = async (video: VideoMetadata, description?: string): Promise<void> => {
    const id = bookIdForVideo(video.videoId);
    const existing = useLibraryStore.getState().books[id];
    if (!existing) {
      await useLibraryStore.getState().addBook(importService.buildAudiobook(video, description));
    }
    router.push({ pathname: '/book/[id]', params: { id, tab: existing?.audioSource ? 'synopsis' : 'audio' } });
  };

  return { addVideo, isInLibrary };
}
