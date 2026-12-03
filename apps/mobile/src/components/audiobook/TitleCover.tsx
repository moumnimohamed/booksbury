import BookOpen from 'lucide-react-native/icons/book-open';
import { useId } from 'react';
import { StyleSheet, View, type DimensionValue } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { Text } from '@/components/ui/Text';
import { layout } from '@/constants/layout';
import { coverGradients, coverText, radius, sizes, space } from '@/theme/tokens';
import { gradientIndexFor } from '@/utils/coverGradient';

const styles = StyleSheet.create({
  cover: { borderRadius: radius.md, overflow: 'hidden', padding: space[3], gap: space[2] },
  middle: { flex: 1, justifyContent: 'center' },
  title: { color: coverText.title },
  author: { color: coverText.author },
});

const TITLE_LINES = 5;
const AUTHOR_LINES = 2;
const MARK_SIZE = 20;

type TitleCoverProps = {
  title: string;
  author: string;
  width?: DimensionValue;
};

/**
 * A cover drawn in the app for a book without a picture: the title and
 * author on a soft gradient, with the shape of a book cover. Each book gets
 * its own gradient from `coverGradients`, the same one every time. The
 * colours are fixed, so the dark text reads the same in both themes.
 * Decorative: the title is written next to it, so screen readers skip it.
 */
export const TitleCover = ({ title, author, width = '100%' }: TitleCoverProps) => {
  // SVG ids are global on web: each cover needs its own.
  const gradientId = `cover-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const gradient = coverGradients[gradientIndexFor(title, coverGradients.length)];

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.cover, { width, aspectRatio: layout.coverAspectRatio }]}>
      <Svg style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={gradient.from} />
            <Stop offset="1" stopColor={gradient.to} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${gradientId})`} />
      </Svg>
      <BookOpen size={MARK_SIZE} color={coverText.author} strokeWidth={sizes.iconStroke} />
      <View style={styles.middle}>
        <Text variant="headline" numberOfLines={TITLE_LINES} style={styles.title}>
          {title}
        </Text>
      </View>
      {!!author && (
        <Text variant="caption" numberOfLines={AUTHOR_LINES} style={styles.author}>
          {author}
        </Text>
      )}
    </View>
  );
};
