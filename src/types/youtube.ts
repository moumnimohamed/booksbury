export type VideoMetadataSource = 'data-api' | 'oembed';

export type VideoMetadata = {
  videoId: string;
  title: string;
  author: string;
  /** Empty when the metadata came from oEmbed, which does not expose it. */
  description: string;
  thumbnailUrl: string | null;
  /** `0` when the metadata came from oEmbed, which does not expose it. */
  durationSec: number;
  publishedAt: string | null;
  source: VideoMetadataSource;
};

export type YouTubeErrorCode =
  | 'invalid-url'
  | 'not-found'
  | 'private'
  | 'invalid-key'
  | 'quota'
  | 'missing-key'
  | 'network'
  | 'unknown';

export class YouTubeError extends Error {
  readonly code: YouTubeErrorCode;

  constructor(code: YouTubeErrorCode, message: string) {
    super(message);
    this.name = 'YouTubeError';
    this.code = code;
  }
}
