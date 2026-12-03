import { useRouter } from 'expo-router';
import { useState } from 'react';

import { bookIdForVideo, importService } from '@/services/import/importService';
import { youtubeService } from '@/services/youtube/youtubeService';
import { useAudioDownloadStore } from '@/store/audioDownloadStore';
import { useLibraryStore } from '@/store/libraryStore';
import { useSuggestionCoverStore } from '@/store/suggestionCoverStore';
import { useTranscriptStore } from '@/store/transcriptStore';
import type { VideoMetadata } from '@/types/youtube';

type AddOptions = {
  /** Replace the current page instead of pushing the book page on top of it. */
  replace?: boolean;
};

/**
 * Adds a video to the library as an audiobook (or opens it when it is already
 * there) and takes the user to its page.
 *
 * Search results only carry a snippet of the description. Without an explicit
 * description, the full metadata is fetched first so chapters can be detected.
 *
 * Audio and text fetched before saving (on the import page) are attached here:
 * a finished download is taken from the staging area, a running one attaches
 * itself when it ends, and an extracted transcript is written to disk. A
 * suggested book keeps the AI cover painted for its card.
 */
/**
 * Videos being added right now, shared by every screen. Fetching the full
 * metadata takes a moment, and a second tap meanwhile used to add and open
 * the book twice.
 */
const inFlight = new Set<string>();

export const useAddVideo = () => {
  const router = useRouter();
  /** The video this screen is adding, to show a spinner on its card. */
  const [addingVideoId, setAddingVideoId] = useState<string | null>(null);

  const isInLibrary = (videoId: string): boolean =>
    bookIdForVideo(videoId) in useLibraryStore.getState().books;

  const addVideo = async (video: VideoMetadata, description?: string, options: AddOptions = {}): Promise<void> => {
    if (inFlight.has(video.videoId)) return;
    inFlight.add(video.videoId);
    setAddingVideoId(video.videoId);
    try {
      const id = bookIdForVideo(video.videoId);
      const library = useLibraryStore.getState();
      if (!library.books[id]) {
        const full =
          description === undefined ? await youtubeService.getVideo(video.videoId).catch(() => video) : video;
        const cover = useSuggestionCoverStore.getState().copyCoverForBook(video.videoId, id);
        await library.addBook({ ...importService.buildAudiobook(full, description), cover });
        const staged = useAudioDownloadStore.getState().takeStaged(id);
        if (staged) await library.setAudioSource(id, staged);
        useTranscriptStore.getState().persist(id);
      }

      const target = { pathname: '/book/[id]', params: { id } } as const;
      if (options.replace) {
        router.replace(target);
      } else {
        // `navigate` reuses the book page when it is already open.
        router.navigate(target);
      }
    } finally {
      inFlight.delete(video.videoId);
      setAddingVideoId(null);
    }
  };

  return { addVideo, isInLibrary, addingId: addingVideoId };
};
