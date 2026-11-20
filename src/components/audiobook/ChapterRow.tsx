import { Pressable, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Icon } from '@/components/ui/Icon';
import { useTheme } from '@/theme';
import type { Chapter } from '@/types/audiobook';
import { formatClock, formatDuration } from '@/utils/time';

type ChapterRowProps = {
  chapter: Chapter;
  /** The chapter being played right now. */
  active: boolean;
  playing: boolean;
  onPress: () => void;
  disabled?: boolean;
};

export function ChapterRow({ chapter, active, playing, onPress, disabled = false }: ChapterRowProps) {
  const { colors, dimensions, radius, spacing } = useTheme();
  const length = chapter.durationSec > 0 ? ` · ${formatDuration(chapter.durationSec)}` : '';

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={`Chapter ${chapter.index + 1}, ${chapter.title}`}
      accessibilityState={{ selected: active, disabled }}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        paddingVertical: spacing.md,
        paddingHorizontal: spacing.md,
        borderRadius: radius.md,
        backgroundColor: active ? colors.surface : undefined,
        borderWidth: dimensions.borderWidth,
        borderColor: active ? colors.borderActive : colors.border,
        opacity: pressed ? 0.7 : 1,
      })}>
      <View style={{ width: dimensions.icon.md, alignItems: 'center' }}>
        {active ? (
          <Icon name={playing ? 'pause' : 'play'} size={dimensions.icon.sm} color="accent" />
        ) : (
          <AppText variant="subheading" color="textSecondary">
            {chapter.index + 1}
          </AppText>
        )}
      </View>
      <View style={{ flex: 1, gap: spacing.xxs }}>
        <AppText variant="subheading" numberOfLines={2}>
          {chapter.title}
        </AppText>
        <AppText variant="caption" color="textSecondary">
          {formatClock(chapter.startSec)}
          {length}
        </AppText>
      </View>
    </Pressable>
  );
}
