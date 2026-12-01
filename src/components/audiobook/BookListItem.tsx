import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { useTheme } from '@/theme';
import { progressRatio } from '@/utils/time';

import { Cover } from './Cover';

type BookListItemProps = {
  title: string;
  author: string;
  thumbnailUrl: string | null;
  /** Small line under the author, for example "12 chapters · 5h 20m". */
  meta: string;
  onPress: () => void;
  /** Listening progress, shown as a thin bar when started. */
  positionSec?: number;
  durationSec?: number;
  /** Optional control on the right. */
  trailing?: ReactNode;
};

/** Library row: a small tall cover, the title in serif, the author and a progress line. */
export function BookListItem({
  title,
  author,
  thumbnailUrl,
  meta,
  onPress,
  positionSec = 0,
  durationSec = 0,
  trailing,
}: BookListItemProps) {
  const { dimensions, radius, spacing } = useTheme();
  const ratio = progressRatio(positionSec, durationSec);

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${title}, ${author}`}
        style={({ pressed }) => ({
          flex: 1,
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.lg,
          opacity: pressed ? 0.7 : 1,
        })}>
        <Cover
          uri={thumbnailUrl}
          width={dimensions.thumbnail}
          aspectRatio={dimensions.bookCard.coverAspectRatio}
          borderRadius={radius.xs}
        />
        <View style={{ flex: 1, gap: spacing.xxs }}>
          <AppText variant="subheading" numberOfLines={1}>
            {title}
          </AppText>
          <AppText variant="body" numberOfLines={1}>
            {author}
          </AppText>
          <AppText variant="caption" color="textSecondary" numberOfLines={1}>
            {meta}
          </AppText>
          {ratio > 0 ? <ProgressBar value={ratio} style={{ marginTop: spacing.xs }} /> : null}
        </View>
      </Pressable>
      {trailing}
    </View>
  );
}
