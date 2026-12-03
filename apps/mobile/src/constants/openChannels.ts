export type OpenChannel = {
  /** YouTube channel id ("UC..."). */
  id: string;
  name: string;
};

/**
 * YouTube channels that only publish LibriVox recordings, which are in the
 * public domain. Book suggestions come from these channels only.
 *
 * A list of trusted channels rather than a keyword filter: anyone can write
 * "public domain" or "LibriVox" in a title or description, but only these
 * channels can publish under their own id.
 */
export const OPEN_CHANNELS: readonly OpenChannel[] = [
  // The official LibriVox channel.
  { id: 'UCsHiFXTYJrc6ZKK_HJMX6jA', name: 'LibriVox Audiobooks' },
  // Its descriptions say "Audio content is a Librivox recording. All Librivox recordings are in the public domain".
  { id: 'UCf099SXtegD4kv9-M3GIgnw', name: 'Greatest AudioBooks' },
];

export const isOpenChannel = (channelId: string | null): boolean =>
  !!channelId && OPEN_CHANNELS.some((channel) => channel.id === channelId);
