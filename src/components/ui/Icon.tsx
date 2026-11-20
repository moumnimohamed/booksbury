import { Image } from 'expo-image';
import type { ImageStyle, StyleProp } from 'react-native';

import { useTheme, type ColorToken } from '@/theme';

/**
 * Icon registry. Files prefixed "Figma" in the comments are exported from the
 * design as is. The others follow the same 24px outline style for the screens
 * the design does not cover.
 */
const sources = {
  // Figma
  'logo-book': require('@/assets/icons/logo-book.svg'),
  search: require('@/assets/icons/search.svg'),
  home: require('@/assets/icons/home.svg'),
  'home-active': require('@/assets/icons/home-active.svg'),
  more: require('@/assets/icons/more.svg'),
  'more-active': require('@/assets/icons/more-active.svg'),
  save: require('@/assets/icons/save.svg'),
  'save-light': require('@/assets/icons/save-light.svg'),
  profile: require('@/assets/icons/profile.svg'),
  'arrow-left': require('@/assets/icons/arrow-left.svg'),
  book: require('@/assets/icons/book.svg'),
  'play-circle': require('@/assets/icons/play-circle.svg'),
  'play-triangle': require('@/assets/icons/play-triangle.svg'),
  // Supplementary
  add: require('@/assets/icons/add.svg'),
  close: require('@/assets/icons/close.svg'),
  play: require('@/assets/icons/play.svg'),
  pause: require('@/assets/icons/pause.svg'),
  next: require('@/assets/icons/next.svg'),
  previous: require('@/assets/icons/previous.svg'),
  'rotate-left': require('@/assets/icons/rotate-left.svg'),
  'rotate-right': require('@/assets/icons/rotate-right.svg'),
  trash: require('@/assets/icons/trash.svg'),
  link: require('@/assets/icons/link.svg'),
  music: require('@/assets/icons/music.svg'),
  'chevron-right': require('@/assets/icons/chevron-right.svg'),
  'chevron-down': require('@/assets/icons/chevron-down.svg'),
  tick: require('@/assets/icons/tick.svg'),
  list: require('@/assets/icons/list.svg'),
} as const;

export type IconName = keyof typeof sources;

type IconProps = {
  name: IconName;
  size?: number;
  /** Tints the icon. Leave undefined to keep the colors drawn in the file. */
  color?: ColorToken;
  style?: StyleProp<ImageStyle>;
};

export function Icon({ name, size, color, style }: IconProps) {
  const { colors, dimensions } = useTheme();
  const side = size ?? dimensions.icon.md;
  return (
    <Image
      source={sources[name]}
      style={[{ width: side, height: side }, style]}
      tintColor={color ? colors[color] : undefined}
      contentFit="contain"
      accessible={false}
    />
  );
}
