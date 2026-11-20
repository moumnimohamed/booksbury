import { youtubeService } from '@/services/youtube/youtubeService';
import type { Audiobook } from '@/types/audiobook';
import { YouTubeError, type VideoMetadata } from '@/types/youtube';
import { parseChapters } from '@/utils/chapterParser';
import { buildWatchUrl, extractVideoId } from '@/utils/youtubeUrl';

export const bookIdForVideo = (videoId: string): string => `yt_${videoId}`;

export const importService = {
  /** Validates a link and fetches the metadata of the video behind it. */
  async fetchVideo(input: string, apiKey: string | null, signal?: AbortSignal): Promise<VideoMetadata> {
    const videoId = extractVideoId(input);
    if (!videoId) {
      throw new YouTubeError('invalid-url', 'This does not look like a YouTube video link.');
    }
    return youtubeService.getVideo(videoId, apiKey, signal);
  },

  /**
   * Builds the audiobook stored in the library. Chapters come from the
   * timestamps of the description. The audio is attached separately.
   */
  buildAudiobook(video: VideoMetadata, description = video.description): Audiobook {
    return {
      id: bookIdForVideo(video.videoId),
      videoId: video.videoId,
      sourceUrl: buildWatchUrl(video.videoId),
      title: video.title,
      author: video.author,
      description,
      thumbnailUrl: video.thumbnailUrl,
      durationSec: video.durationSec,
      publishedAt: video.publishedAt,
      chapters: parseChapters(description, video.durationSec),
      audioSource: null,
      saved: false,
      addedAt: Date.now(),
    };
  },
};
