const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

const YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
]);

const PATH_PREFIXES = ['/embed/', '/shorts/', '/live/', '/v/'];

const asVideoId = (candidate: string | null | undefined): string | null =>
  candidate && VIDEO_ID.test(candidate) ? candidate : null;

/**
 * Extracts the video id from the URL formats YouTube hands out
 * (watch, youtu.be, embed, shorts, live) or from a bare 11 character id.
 */
export const extractVideoId = (input: string): string | null => {
  const value = input.trim();
  if (value.length === 0) return null;
  if (VIDEO_ID.test(value)) return value;

  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
  } catch {
    return null;
  }

  const host = url.hostname.toLowerCase();
  if (host === 'youtu.be') {
    return asVideoId(url.pathname.split('/')[1]);
  }
  if (!YOUTUBE_HOSTS.has(host)) return null;

  if (url.pathname === '/watch') {
    return asVideoId(url.searchParams.get('v'));
  }
  const prefix = PATH_PREFIXES.find((candidate) => url.pathname.startsWith(candidate));
  return prefix ? asVideoId(url.pathname.slice(prefix.length).split('/')[0]) : null;
};

export const buildWatchUrl = (videoId: string): string => {
  return `https://www.youtube.com/watch?v=${videoId}`;
};

export const isYouTubeHost = (hostname: string): boolean => {
  const host = hostname.toLowerCase();
  return (
    host === 'youtu.be' ||
    YOUTUBE_HOSTS.has(host) ||
    host.endsWith('.youtube.com') ||
    host.endsWith('.googlevideo.com')
  );
};
