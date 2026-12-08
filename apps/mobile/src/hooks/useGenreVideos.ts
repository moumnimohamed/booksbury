import { useEffect, useState } from 'react';

import { genreByKey } from '@/constants/categories';
import { youtubeService } from '@/services/youtube/youtubeService';
import { useSettingsStore } from '@/store/settingsStore';
import type { VideoMetadata } from '@/types/youtube';

import { useAsyncTask, type AsyncTaskState } from './useAsyncTask';

/** The audiobooks of a genre shelf in the app language, with a way to retry after an error. */
export const useGenreVideos = (genreKey: string): { state: AsyncTaskState<VideoMetadata[]>; retry: () => void } => {
  const { state, run } = useAsyncTask<VideoMetadata[]>();
  const [fetchAttempt, setFetchAttempt] = useState(0);
  const language = useSettingsStore((state) => state.language);

  useEffect(() => {
    const genre = genreByKey(genreKey, language);
    if (!genre) return;
    void run((signal) => youtubeService.searchGenre(genre, signal));
  }, [genreKey, language, fetchAttempt, run]);

  return { state, retry: () => setFetchAttempt((value) => value + 1) };
};
