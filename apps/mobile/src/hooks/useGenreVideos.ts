import { useEffect, useState } from 'react';

import { genreByKey } from '@/constants/categories';
import { youtubeService } from '@/services/youtube/youtubeService';
import type { VideoMetadata } from '@/types/youtube';

import { useAsyncTask, type AsyncTaskState } from './useAsyncTask';

/** Public-domain audiobooks of a genre, with a way to retry after an error. */
export const useGenreVideos = (genreKey: string): { state: AsyncTaskState<VideoMetadata[]>; retry: () => void } => {
  const { state, run } = useAsyncTask<VideoMetadata[]>();
  const [fetchAttempt, setFetchAttempt] = useState(0);

  useEffect(() => {
    const genre = genreByKey(genreKey);
    if (!genre) return;
    void run((signal) => youtubeService.searchOpenBooks(genre.query, signal));
  }, [genreKey, fetchAttempt, run]);

  return { state, retry: () => setFetchAttempt((value) => value + 1) };
};
