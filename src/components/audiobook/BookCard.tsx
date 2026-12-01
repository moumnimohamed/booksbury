import { ActivityIndicator, Pressable, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { useTheme } from '@/theme';

import { Cover } from './Cover';

type BookCardProps = {
  title: string;
  author: string;
  coverUri: string | null;
  onPress: () => void;
  /** Between 0 and 1. A thin bar is shown under the cover when above 0. */
  progress?: number;
  width?: number;
  /** Shows a spinner on the cover and ignores taps, while the book is being added. */
  loading?: boolean;
};

/** Tall cover with the title and author under it (Figma Home, "Book" component). */
export function BookCard({ title, author, coverUri, onPress, progress = 0, width, loading = false }: BookCardProps) {
  const { colors, dimensions, radius, shadows, spacing } = useTheme();
  const side = width ?? dimensions.bookCard.width;
  return (
    <Pressable
      onPress={onPress}
      disabled={loading}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${author}`}
      accessibilityState={{ busy: loading }}
      style={({ pressed }) => ({ width: side, gap: spacing.md, opacity: pressed ? 0.8 : 1 })}>
      <View style={[{ borderRadius: radius.sm }, shadows.cover]}>
        <Cover uri={coverUri} aspectRatio={dimensions.bookCard.coverAspectRatio} borderRadius={radius.sm} />
        {loading ? (
          <View
            style={{
              position: 'absolute',
              top: 0,
              right: 0,
              bottom: 0,
              left: 0,
              borderRadius: radius.sm,
              backgroundColor: colors.scrim,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <ActivityIndicator color={colors.textOnImage} />
          </View>
        ) : null}
      </View>
      <View style={{ gap: spacing.xxs }}>
        <AppText variant="subheading" numberOfLines={1}>
          {title}
        </AppText>
        <AppText variant="body" numberOfLines={1}>
          {author}
        </AppText>
        {progress > 0 ? <ProgressBar value={progress} style={{ marginTop: spacing.xs }} /> : null}
      </View>
    </Pressable>
  );
}
