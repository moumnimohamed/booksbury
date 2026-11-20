import { YouTubeError, type VideoMetadata } from '@/types/youtube';
import { parseIsoDuration } from '@/utils/time';
import { buildWatchUrl } from '@/utils/youtubeUrl';

/**
 * YouTube metadata through documented endpoints only:
 *  - YouTube Data API v3 (needs the user's API key): full metadata, search.
 *  - oEmbed (no key): title, channel and thumbnail only.
 *
 * Nothing here touches audio or video streams.
 */
const DATA_API = 'https://www.googleapis.com/youtube/v3';
const OEMBED = 'https://www.youtube.com/oembed';
const SEARCH_PAGE_SIZE = 20;

type Thumbnail = { url: string };
type Thumbnails = Partial<Record<'maxres' | 'standard' | 'high' | 'medium' | 'default', Thumbnail>>;

type VideoItem = {
  id: string;
  snippet?: {
    title?: string;
    description?: string;
    channelTitle?: string;
    publishedAt?: string;
    thumbnails?: Thumbnails;
  };
  contentDetails?: { duration?: string };
};

type VideosResponse = { items?: VideoItem[] };
type SearchResponse = { items?: { id?: { videoId?: string } }[] };
type ApiErrorResponse = { error?: { message?: string; errors?: { reason?: string }[] } };
type OEmbedResponse = { title?: string; author_name?: string; thumbnail_url?: string };

const searchCache = new Map<string, VideoMetadata[]>();

function pickThumbnail(thumbnails: Thumbnails | undefined): string | null {
  if (!thumbnails) return null;
  const best =
    thumbnails.maxres ?? thumbnails.standard ?? thumbnails.high ?? thumbnails.medium ?? thumbnails.default;
  return best?.url ?? null;
}

function toMetadata(item: VideoItem): VideoMetadata {
  return {
    videoId: item.id,
    title: item.snippet?.title ?? 'Untitled',
    author: item.snippet?.channelTitle ?? 'Unknown channel',
    description: item.snippet?.description ?? '',
    thumbnailUrl: pickThumbnail(item.snippet?.thumbnails),
    durationSec: parseIsoDuration(item.contentDetails?.duration ?? ''),
    publishedAt: item.snippet?.publishedAt ?? null,
    source: 'data-api',
  };
}

async function request(url: string, signal?: AbortSignal): Promise<Response> {
  try {
    return await fetch(url, { signal });
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') throw error;
    throw new YouTubeError('network', 'Could not reach YouTube. Check your connection.');
  }
}

async function dataApi<T>(path: string, params: Record<string, string>, signal?: AbortSignal): Promise<T> {
  const query = new URLSearchParams(params).toString();
  const response = await request(`${DATA_API}/${path}?${query}`, signal);
  if (response.ok) return (await response.json()) as T;

  const body = (await response.json().catch(() => ({}))) as ApiErrorResponse;
  const reason = body.error?.errors?.[0]?.reason ?? '';
  if (reason.toLowerCase().includes('quota') || reason === 'rateLimitExceeded') {
    throw new YouTubeError('quota', 'The daily quota of this API key is used up. Try again tomorrow.');
  }
  if (response.status === 400 || response.status === 403) {
    throw new YouTubeError('invalid-key', 'YouTube rejected the API key. Check it in Settings.');
  }
  throw new YouTubeError('unknown', body.error?.message ?? `YouTube answered with ${response.status}.`);
}

async function fetchWithDataApi(videoIds: string[], apiKey: string, signal?: AbortSignal): Promise<VideoMetadata[]> {
  if (videoIds.length === 0) return [];
  const data = await dataApi<VideosResponse>(
    'videos',
    { part: 'snippet,contentDetails', id: videoIds.join(','), key: apiKey },
    signal,
  );
  return (data.items ?? []).map(toMetadata);
}

async function fetchWithOEmbed(videoId: string, signal?: AbortSignal): Promise<VideoMetadata> {
  const query = new URLSearchParams({ url: buildWatchUrl(videoId), format: 'json' }).toString();
  const response = await request(`${OEMBED}?${query}`, signal);
  if (response.status === 401 || response.status === 403) {
    throw new YouTubeError('private', 'This video is private or cannot be embedded.');
  }
  if (response.status === 400 || response.status === 404) {
    throw new YouTubeError('not-found', 'No video was found for this link.');
  }
  if (!response.ok) {
    throw new YouTubeError('unknown', `YouTube answered with ${response.status}.`);
  }
  const data = (await response.json()) as OEmbedResponse;
  return {
    videoId,
    title: data.title ?? 'Untitled',
    author: data.author_name ?? 'Unknown channel',
    description: '',
    thumbnailUrl: data.thumbnail_url ?? null,
    durationSec: 0,
    publishedAt: null,
    source: 'oembed',
  };
}

export const youtubeService = {
  /**
   * Metadata of one video. With an API key the description and duration are
   * included. Without one, only what oEmbed exposes is returned.
   */
  async getVideo(videoId: string, apiKey: string | null, signal?: AbortSignal): Promise<VideoMetadata> {
    if (!apiKey) return fetchWithOEmbed(videoId, signal);
    const [video] = await fetchWithDataApi([videoId], apiKey, signal);
    if (!video) throw new YouTubeError('not-found', 'No video was found for this link.');
    return video;
  },

  /** Searches long videos. Results are cached for the session to spare quota. */
  async search(query: string, apiKey: string | null, signal?: AbortSignal): Promise<VideoMetadata[]> {
    if (!apiKey) {
      throw new YouTubeError('missing-key', 'Add a YouTube Data API key in Settings to search YouTube.');
    }
    const cacheKey = query.trim().toLowerCase();
    const cached = searchCache.get(cacheKey);
    if (cached) return cached;

    const found = await dataApi<SearchResponse>(
      'search',
      {
        part: 'snippet',
        type: 'video',
        videoDuration: 'long',
        maxResults: String(SEARCH_PAGE_SIZE),
        q: query,
        key: apiKey,
      },
      signal,
    );
    const ids = (found.items ?? [])
      .map((item) => item.id?.videoId)
      .filter((id): id is string => typeof id === 'string');
    const videos = await fetchWithDataApi(ids, apiKey, signal);
    // Keep the relevance order returned by the search endpoint.
    const byId = new Map(videos.map((video) => [video.videoId, video]));
    const ordered = ids.map((id) => byId.get(id)).filter((video): video is VideoMetadata => !!video);
    searchCache.set(cacheKey, ordered);
    return ordered;
  },

  clearCache(): void {
    searchCache.clear();
  },
};
