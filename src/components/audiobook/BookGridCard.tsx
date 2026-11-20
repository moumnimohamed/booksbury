import { Pressable, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { useTheme } from '@/theme';

import { Cover } from './Cover';

type BookGridCardProps = {
  title: string;
  author: string;
  thumbnailUrl: string | null;
  /** Shown where the design shows a price, for example the duration. */
  figure: string;
  actionLabel: string;
  onPress: () => void;
  onAction: () => void;
  actionLoading?: boolean;
};

/** Card of the Explore grid (Figma node 849:1907). */
export function BookGridCard({
  title,
  author,
  thumbnailUrl,
  figure,
  actionLabel,
  onPress,
  onAction,
  actionLoading = false,
}: BookGridCardProps) {
  const { colors, dimensions, radius, spacing } = useTheme();
  return (
    <View style={{ padding: spacing.card, borderRadius: radius.md, backgroundColor: colors.card }}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${title} by ${author}`}
        style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
        <Cover uri={thumbnailUrl} aspectRatio={dimensions.gridCard.coverAspectRatio} />
        <AppText variant="heading" numberOfLines={1} style={{ marginTop: spacing.xxs }}>
          {title}
        </AppText>
        <AppText variant="caption" color="textSecondary" numberOfLines={1} style={{ marginTop: -spacing.xxs }}>
          By {author}
        </AppText>
      </Pressable>
      <View
        style={{
          marginTop: spacing.sm,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: spacing.sm,
        }}>
        <AppText variant="heading" numberOfLines={1} style={{ flexShrink: 1 }}>
          {figure}
        </AppText>
        <Button label={actionLabel} size="compact" onPress={onAction} loading={actionLoading} />
      </View>
    </View>
  );
}
