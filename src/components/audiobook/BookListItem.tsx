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
  /** Optional control on the right, for example an "Add" button. */
  trailing?: ReactNode;
};

/** Row of the "Popular Books" list on the Home screen (Figma node 931:1684). */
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
  const { dimensions, spacing } = useTheme();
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
          gap: spacing.component,
          opacity: pressed ? 0.7 : 1,
        })}>
        <Cover uri={thumbnailUrl} width={dimensions.thumbnail} height={dimensions.thumbnail} />
        <View style={{ flex: 1, gap: spacing.xxs }}>
          <AppText variant="subheading" numberOfLines={1}>
            {title}
          </AppText>
          <AppText variant="caption" color="textSecondary" numberOfLines={1}>
            {author}
          </AppText>
          <AppText variant="micro" color="textSecondary" numberOfLines={1}>
            {meta}
          </AppText>
          {ratio > 0 ? <ProgressBar value={ratio} style={{ marginTop: spacing.xxs }} /> : null}
        </View>
      </Pressable>
      {trailing}
    </View>
  );
}
