import { Image } from 'expo-image';
import type { ImageStyle, StyleProp } from 'react-native';

import { useTheme, type ColorToken } from '@/theme';

/** Icon registry. Every file is a 24px outline icon tinted at runtime. */
const sources = {
  // Navigation
  grid: require('@/assets/icons/grid.svg'),
  'grid-active': require('@/assets/icons/grid-active.svg'),
  search: require('@/assets/icons/search.svg'),
  'search-active': require('@/assets/icons/search-active.svg'),
  bookmark: require('@/assets/icons/bookmark.svg'),
  'bookmark-active': require('@/assets/icons/bookmark-active.svg'),
  user: require('@/assets/icons/user.svg'),
  'user-active': require('@/assets/icons/user-active.svg'),
  'arrow-left': require('@/assets/icons/arrow-left.svg'),
  'more-horizontal': require('@/assets/icons/more-horizontal.svg'),
  'chevron-right': require('@/assets/icons/chevron-right.svg'),
  'chevron-down': require('@/assets/icons/chevron-down.svg'),
  close: require('@/assets/icons/close.svg'),
  // Player
  play: require('@/assets/icons/play.svg'),
  pause: require('@/assets/icons/pause.svg'),
  next: require('@/assets/icons/next.svg'),
  previous: require('@/assets/icons/previous.svg'),
  'rotate-left': require('@/assets/icons/rotate-left.svg'),
  'rotate-right': require('@/assets/icons/rotate-right.svg'),
  music: require('@/assets/icons/music.svg'),
  speed: require('@/assets/icons/speed.svg'),
  // Content
  'logo-book': require('@/assets/icons/logo-book.svg'),
  book: require('@/assets/icons/book.svg'),
  list: require('@/assets/icons/list.svg'),
  text: require('@/assets/icons/text.svg'),
  clock: require('@/assets/icons/clock.svg'),
  globe: require('@/assets/icons/globe.svg'),
  image: require('@/assets/icons/image.svg'),
  youtube: require('@/assets/icons/youtube.svg'),
  // Actions
  add: require('@/assets/icons/add.svg'),
  link: require('@/assets/icons/link.svg'),
  share: require('@/assets/icons/share.svg'),
  trash: require('@/assets/icons/trash.svg'),
  tick: require('@/assets/icons/tick.svg'),
} as const;

export type IconName = keyof typeof sources;

type IconProps = {
  name: IconName;
  size?: number;
  /** Tints the icon. Defaults to the primary icon color. */
  color?: ColorToken;
  style?: StyleProp<ImageStyle>;
};

export function Icon({ name, size, color = 'icon', style }: IconProps) {
  const { colors, dimensions } = useTheme();
  const side = size ?? dimensions.icon.md;
  return (
    <Image
      source={sources[name]}
      style={[{ width: side, height: side }, style]}
      tintColor={colors[color]}
      contentFit="contain"
      accessible={false}
    />
  );
}
