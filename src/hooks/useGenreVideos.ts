import { useEffect, useState } from 'react';

import { genreByKey } from '@/constants/categories';
import { youtubeService } from '@/services/youtube/youtubeService';
import type { VideoMetadata } from '@/types/youtube';

import { useAsyncTask, type AsyncTaskState } from './useAsyncTask';

/** YouTube audiobooks of a genre, with a way to retry after an error. */
export function useGenreVideos(genreKey: string): { state: AsyncTaskState<VideoMetadata[]>; retry: () => void } {
  const { state, run } = useAsyncTask<VideoMetadata[]>();
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const genre = genreByKey(genreKey);
    if (!genre) return;
    void run((signal) => youtubeService.search(genre.query, signal));
  }, [genreKey, attempt, run]);

  return { state, retry: () => setAttempt((value) => value + 1) };
}
