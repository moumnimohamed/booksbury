import type { ParseKeys } from 'i18next';
import { YTNodes, type Innertube } from 'youtubei.js/react-native';

import type { Genre } from '@/constants/categories';
import type { AppLanguage } from '@/utils/appLanguage';
import { isOpenChannel, OPEN_CHANNELS, type OpenChannel } from '@/constants/openChannels';
import { i18n } from '@/i18n/i18n';
import { YouTubeError, type Transcript, type VideoMetadata, type YouTubeErrorCode } from '@/types/youtube';
import { cleanAudiobookTitle, findTitlePart, isFullRecording } from '@/utils/audiobookTitle';
import { parseCaptions } from '@/utils/captionParser';
import { interleaveUnique, isSuggestibleBook } from '@/utils/openBooks';

import { getInnertube, METADATA_CLIENT, STREAM_CLIENT } from './innertube';

/**
 * Everything the app reads from YouTube: metadata, search, audio streams and
 * captions. It goes through youtubei.js, so no API key is involved.
 */
type BasicInfo = Awaited<ReturnType<Innertube['getBasicInfo']>>;
type Channel = Awaited<ReturnType<Innertube['getChannel']>>;
type Format = NonNullable<BasicInfo['streaming_data']>['adaptive_formats'][number];
type CaptionTrack = NonNullable<NonNullable<BasicInfo['captions']>['caption_tracks']>[number];

/** A downloadable audio stream. The URL expires after a few hours. */
export type AudioStream = {
  url: string;
  sizeBytes: number;
  mimeType: string;
  bitrate: number;
};

const searchCache = new Map<string, VideoMetadata[]>();

/** Channel pages of the public-domain channels, loaded once: a search inside a channel starts from its page. */
const channelPages = new Map<string, Promise<Channel>>();

const throwIfAborted = (signal?: AbortSignal): void => {
  if (!signal?.aborted) return;
  const error = new Error('The request was cancelled.');
  error.name = 'AbortError';
  throw error;
};

/** Words added to a free-text search so YouTube answers with books read aloud in that language. */
const AUDIOBOOK_WORDS: Record<Exclude<AppLanguage, 'en'>, string> = { fr: 'livre audio', ar: 'كتاب مسموع' };

/** What the user reads for each kind of failure, as keys: the text is made when the error is, in the app language of that moment. */
const ERROR_KEYS = {
  'invalid-url': 'errors.youtubeInvalidUrl',
  'not-found': 'errors.youtubeNotFound',
  private: 'errors.youtubePrivate',
  unavailable: 'errors.youtubeUnavailable',
  'no-audio': 'errors.youtubeNoAudio',
  'no-captions': 'errors.youtubeNoCaptions',
  'rate-limited': 'errors.youtubeRateLimited',
  network: 'errors.youtubeNetwork',
  unknown: 'errors.youtubeUnknown',
} as const satisfies Record<YouTubeErrorCode, ParseKeys>;

const youtubeError = (code: YouTubeErrorCode): YouTubeError => new YouTubeError(code, i18n.t(ERROR_KEYS[code]));

const toYouTubeError = (error: unknown): YouTubeError => {
  if (error instanceof YouTubeError) return error;
  const message = error instanceof Error ? error.message : '';
  if (/network request failed|failed to fetch|network error/i.test(message)) return youtubeError('network');
  if (/video is unavailable/i.test(message)) return youtubeError('not-found');
  return message ? new YouTubeError('unknown', message) : youtubeError('unknown');
};

/** Runs a request on the shared client and turns its failures into `YouTubeError`s. */
const call = async <T>(task: (youtube: Innertube) => Promise<T>, signal?: AbortSignal): Promise<T> => {
  throwIfAborted(signal);
  try {
    const result = await task(await getInnertube());
    throwIfAborted(signal);
    return result;
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') throw error;
    throw toYouTubeError(error);
  }
};

const assertPlayable = (info: BasicInfo): void => {
  const status = info.playability_status?.status;
  if (!status || status === 'OK') return;
  // YouTube's own reason is left out: it comes in English whatever the app language.
  if (status === 'ERROR') throw youtubeError('not-found');
  if (status === 'LOGIN_REQUIRED') throw youtubeError('private');
  throw youtubeError('unavailable');
};

/** A failed load is retried on the next search. */
const channelPage = (youtube: Innertube, channelId: string): Promise<Channel> => {
  let page = channelPages.get(channelId);
  if (!page) {
    page = youtube.getChannel(channelId).catch((error: unknown) => {
      channelPages.delete(channelId);
      throw error;
    });
    channelPages.set(channelId, page);
  }
  return page;
};

const streamInfo = (youtube: Innertube, videoId: string): Promise<BasicInfo> => youtube.getBasicInfo(videoId, { client: STREAM_CLIENT });

/** Book title and author from the video title. The channel is the author only outside the public-domain channels. */
const bookText = (rawTitle: string, channelName: string, channelId: string | null): Pick<VideoMetadata, 'title' | 'author'> => {
  const book = cleanAudiobookTitle(rawTitle, channelName);
  return { title: book.title, author: book.author || (isOpenChannel(channelId) ? '' : channelName) };
};

const toMetadata = (videoId: string, info: BasicInfo, web: BasicInfo | null): VideoMetadata => {
  const basic = info.basic_info;
  const channelId = basic.channel_id ?? web?.basic_info.channel_id ?? null;
  const publishedAt = web?.basic_info.publish_date ?? null;
  return {
    videoId,
    ...bookText(basic.title ?? i18n.t('player.untitled'), basic.author ?? i18n.t('player.unknownChannel'), channelId),
    channelId,
    description: basic.short_description ?? '',
    // youtubei.js sorts thumbnails from the largest to the smallest.
    thumbnailUrl: basic.thumbnail?.[0]?.url ?? null,
    durationSec: basic.duration ?? 0,
    publishedAt,
  };
};

const searchResultToMetadata = (video: YTNodes.Video, channel?: OpenChannel): VideoMetadata => {
  const channelId = video.author?.id || channel?.id || null;
  return {
    videoId: video.video_id,
    ...bookText(video.title.toString() || i18n.t('player.untitled'), video.author?.name || channel?.name || i18n.t('player.unknownChannel'), channelId),
    channelId,
    description: video.description,
    thumbnailUrl: video.best_thumbnail?.url ?? null,
    durationSec: video.duration.seconds ?? 0,
    // Search results only carry relative dates like "1 year ago".
    publishedAt: null,
  };
};

/**
 * AAC in an MP4 container (itag 140 or 139), because Opus in WebM does not
 * play on iOS. Videos dubbed in several languages list one stream per
 * language, and some also list a volume-normalised (DRC) copy.
 */
const pickAudioFormat = (formats: Format[]): Format | null => {
  const candidates = formats.filter(
    (format) => format.has_audio && !format.has_video && format.mime_type.startsWith('audio/mp4') && !format.is_drc && (format.content_length ?? 0) > 0,
  );
  const isMainTrack = (format: Format): boolean => (format.audio_track ? format.audio_track.audio_is_default : format.is_original !== false);
  const main = candidates.filter(isMainTrack);
  const pool = main.length > 0 ? main : candidates;
  return pool.sort((a, b) => b.bitrate - a.bitrate)[0] ?? null;
};

/**
 * Captions written by a person beat speech recognition. The language of the
 * speech recognition track is the spoken one, so it decides between several
 * written tracks.
 */
const pickCaptionTrack = (tracks: CaptionTrack[]): CaptionTrack | null => {
  const recognised = tracks.find((track) => track.kind === 'asr');
  const written = tracks.filter((track) => track.kind !== 'asr');
  const spoken = recognised?.language_code.split('-')[0];
  const sameLanguage = spoken ? written.find((track) => track.language_code.split('-')[0] === spoken) : undefined;
  return sameLanguage ?? recognised ?? written[0] ?? null;
};

export const youtubeService = {
  /** Title, channel, full description, duration and thumbnail of one video. */
  getVideo(videoId: string, signal?: AbortSignal): Promise<VideoMetadata> {
    return call(async (youtube) => {
      const [info, web] = await Promise.all([
        streamInfo(youtube, videoId),
        // For the publish date, which the stream client leaves out.
        youtube.getBasicInfo(videoId, { client: METADATA_CLIENT }).catch(() => null),
      ]);
      assertPlayable(info);
      return toMetadata(videoId, info, web);
    }, signal);
  },

  /** Searches long videos. Results are cached for the session. */
  search(query: string, signal?: AbortSignal): Promise<VideoMetadata[]> {
    const cacheKey = query.trim().toLowerCase();
    const cached = searchCache.get(cacheKey);
    if (cached) return Promise.resolve(cached);

    return call(async (youtube) => {
      const results = await youtube.search(query, { type: 'video', duration: 'over_twenty_mins' });
      const videos = results.videos.filterType(YTNodes.Video).map((video) => searchResultToMetadata(video));
      searchCache.set(cacheKey, videos);
      return videos;
    }, signal);
  },

  /**
   * Searches the public-domain channels (src/constants/openChannels.ts) and
   * merges their books, taking turns between channels. When one channel
   * fails, the others still answer. Results are cached for the session.
   */
  searchOpenBooks(query: string, signal?: AbortSignal): Promise<VideoMetadata[]> {
    const cacheKey = `open:${query.trim().toLowerCase()}`;
    const cached = searchCache.get(cacheKey);
    if (cached) return Promise.resolve(cached);

    return call(async (youtube) => {
      const searches = await Promise.allSettled(
        OPEN_CHANNELS.map(async (channel) => {
          const results = await (await channelPage(youtube, channel.id)).search(query);
          return results.videos
            .filterType(YTNodes.Video)
            .filter((video) => isSuggestibleBook(findTitlePart(video.title.toString()), video.duration.seconds ?? 0))
            .map((video) => searchResultToMetadata(video, channel));
        }),
      );
      const lists = searches.flatMap((search) => (search.status === 'fulfilled' ? [search.value] : []));
      if (lists.length === 0) {
        const failure = searches.find((search): search is PromiseRejectedResult => search.status === 'rejected');
        throw failure?.reason;
      }
      const videos = interleaveUnique(lists, (video) => video.videoId);
      searchCache.set(cacheKey, videos);
      return videos;
    }, signal);
  },

  /**
   * The first full recording of each famous book, in the order given, from
   * all of YouTube (these books are not in the public domain, so they are not
   * on the open channels). Summaries and reviews are skipped, and a book
   * whose search fails is left out.
   */
  async searchFamousBooks(titles: readonly string[], signal?: AbortSignal): Promise<VideoMetadata[]> {
    const found: VideoMetadata[] = [];
    // One title after the other, so YouTube is not asked for many searches at once.
    for (const title of titles) {
      const results = await youtubeService.search(title, signal).catch(() => []);
      const book = results.find((video) => isFullRecording(video.title) && !found.some((other) => other.videoId === video.videoId));
      if (book) found.push(book);
    }
    if (found.length === 0) throw new YouTubeError('not-found', i18n.t('errors.noBookFound'));
    return found;
  },

  /**
   * The first public-domain recording of each chosen book, in the order
   * given, from the open channels only. A book whose search fails or finds
   * nothing is left out.
   */
  async searchOpenTitles(titles: readonly string[], signal?: AbortSignal): Promise<VideoMetadata[]> {
    const found: VideoMetadata[] = [];
    // One title after the other, so YouTube is not asked for many searches at once.
    for (const title of titles) {
      const results = await youtubeService.searchOpenBooks(title, signal).catch(() => []);
      const book = results.find((video) => !found.some((other) => other.videoId === video.videoId));
      if (book) found.push(book);
    }
    if (found.length === 0) throw new YouTubeError('not-found', i18n.t('errors.noBookFound'));
    return found;
  },

  /**
   * The books of a genre shelf: its famous books from all of YouTube, its
   * chosen public-domain books, or else a search of the public-domain channels.
   */
  searchGenre(genre: Genre, signal?: AbortSignal): Promise<VideoMetadata[]> {
    if (genre.famousTitles) return youtubeService.searchFamousBooks(genre.famousTitles, signal);
    if (genre.openTitles) return youtubeService.searchOpenTitles(genre.openTitles, signal);
    return youtubeService.searchOpenBooks(genre.query ?? genre.key, signal);
  },

  /**
   * A free-text search for books read in the app language. English searches
   * the public-domain channels, which only read in English. French and Arabic
   * search all of YouTube with the words for "audiobook" added, and skip
   * summaries and reviews.
   */
  async searchBooks(query: string, language: AppLanguage, signal?: AbortSignal): Promise<VideoMetadata[]> {
    if (language === 'en') return youtubeService.searchOpenBooks(query, signal);
    const results = await youtubeService.search(`${query} ${AUDIOBOOK_WORDS[language]}`, signal);
    return results.filter((video) => isFullRecording(video.title));
  },

  /** The best AAC audio stream of a video, with a URL ready to download. */
  getAudioStream(videoId: string, signal?: AbortSignal): Promise<AudioStream> {
    return call(async (youtube) => {
      const info = await streamInfo(youtube, videoId);
      assertPlayable(info);
      const format = pickAudioFormat(info.streaming_data?.adaptive_formats ?? []);
      if (!format?.content_length) throw youtubeError('no-audio');
      const url = await format.decipher(youtube.session.player);
      if (!url) throw youtubeError('no-audio');
      return { url, sizeBytes: format.content_length, mimeType: format.mime_type, bitrate: format.bitrate };
    }, signal);
  },

  /** The text of a video, from its captions (written or auto-generated). */
  getTranscript(videoId: string, signal?: AbortSignal): Promise<Transcript> {
    return call(async (youtube) => {
      const info = await streamInfo(youtube, videoId);
      assertPlayable(info);
      const track = pickCaptionTrack(info.captions?.caption_tracks ?? []);
      if (!track) throw youtubeError('no-captions');
      const response = await fetch(`${track.base_url}&fmt=json3`, { signal });
      if (response.status === 429) throw youtubeError('rate-limited');
      if (!response.ok) throw new YouTubeError('unknown', i18n.t('errors.youtubeCaptionsStatus', { status: response.status }));
      const segments = parseCaptions(await response.text());
      if (segments.length === 0) throw youtubeError('no-captions');
      return {
        videoId,
        languageCode: track.language_code,
        languageName: track.name.toString() || track.language_code,
        autoGenerated: track.kind === 'asr',
        segments,
        extractedAt: Date.now(),
      };
    }, signal);
  },

  clearCache(): void {
    searchCache.clear();
    channelPages.clear();
  },
};
