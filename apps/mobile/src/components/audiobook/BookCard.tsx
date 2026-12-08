import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { ProgressBar } from '@/components/ui/ProgressBar';
import { Spinner } from '@/components/ui/Spinner';
import { Tap } from '@/components/ui/Tap';
import { Text } from '@/components/ui/Text';
import { layout } from '@/constants/layout';
import { useTheme } from '@/hooks/useTheme';
import { radius, space } from '@/theme/tokens';

import { Cover } from './Cover';
import { TitleCover } from './TitleCover';

const styles = StyleSheet.create({
  busy: { alignItems: 'center', justifyContent: 'center', borderRadius: radius.md },
  texts: { gap: 2 },
  progress: { marginTop: space[1] },
  accessory: { position: 'absolute', top: space[2], right: space[2] },
});

type BookCardProps = {
  title: string;
  author: string;
  coverUri: string | null;
  /** How the cover image fills its box, see Cover. */
  coverFill?: 'crop' | 'blur';
  /**
   * For a suggested book: without a cover image, the title and author are
   * drawn as the cover (TitleCover) instead of a book icon.
   */
  hasTitleCover?: boolean;
  onPress: () => void;
  /** Between 0 and 1. A thin ink bar is shown under the title when above 0. */
  progress?: number;
  /** A short line such as "2h 10m left". It takes the place of the author under the title. */
  progressLabel?: string;
  width?: number;
  /** Shows a spinner on the cover and ignores taps, while the book is being added. */
  loading?: boolean;
  /** A small button over the top-right corner of the cover. */
  coverAccessory?: ReactNode;
};

/** Tall cover with the title under it, then the author or the listening progress. */
export const BookCard = ({
  title,
  author,
  coverUri,
  coverFill,
  hasTitleCover = false,
  onPress,
  progress = 0,
  progressLabel,
  width,
  loading = false,
  coverAccessory,
}: BookCardProps) => {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const cardWidth = width ?? layout.bookCardWidth;

  return (
    <Tap
      // Not `disabled`, which would dim the whole card under its spinner.
      onPress={loading ? undefined : onPress}
      accessibilityLabel={author ? `${title}, ${author}` : title}
      accessibilityState={{ busy: loading, disabled: loading }}
      gap={2}
      style={{ width: cardWidth }}>
      <View>
        {!coverUri && hasTitleCover ? (
          <TitleCover title={title} author={author} />
        ) : (
          <Cover uri={coverUri} fill={coverFill} aspectRatio={layout.coverAspectRatio} />
        )}
        {loading && (
          <View style={[StyleSheet.absoluteFill, styles.busy, { backgroundColor: colors.glassFillStrong }]}>
            <Spinner color="ink" />
          </View>
        )}
        {!!coverAccessory && <View style={styles.accessory}>{coverAccessory}</View>}
      </View>
      <View style={styles.texts}>
        <Text variant="label" numberOfLines={1}>
          {title}
        </Text>
        {!progressLabel && (
          <Text variant="caption" color="inkMuted" numberOfLines={1}>
            {author}
          </Text>
        )}
        {progress > 0 && <ProgressBar value={progress} accessibilityLabel={t('book.listeningProgress')} style={styles.progress} />}
        {!!progressLabel && (
          <Text variant="caption" color="inkSubtle" numberOfLines={1}>
            {progressLabel}
          </Text>
        )}
      </View>
    </Tap>
  );
};
