import { useEffect, useState } from 'react';

import { genreByKey } from '@/constants/categories';
import { youtubeService } from '@/services/youtube/youtubeService';
import type { VideoMetadata } from '@/types/youtube';

import { useAsyncTask, type AsyncTaskState } from './useAsyncTask';

/** The audiobooks of a genre shelf, with a way to retry after an error. */
export const useGenreVideos = (genreKey: string): { state: AsyncTaskState<VideoMetadata[]>; retry: () => void } => {
  const { state, run } = useAsyncTask<VideoMetadata[]>();
  const [fetchAttempt, setFetchAttempt] = useState(0);

  useEffect(() => {
    const genre = genreByKey(genreKey);
    if (!genre) return;
    void run((signal) => youtubeService.searchGenre(genre, signal));
  }, [genreKey, fetchAttempt, run]);

  return { state, retry: () => setFetchAttempt((value) => value + 1) };
};
