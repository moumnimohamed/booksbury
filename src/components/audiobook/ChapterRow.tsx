import { Pressable, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Icon } from '@/components/ui/Icon';
import { useTheme } from '@/theme';
import type { Chapter } from '@/types/audiobook';
import { formatClock } from '@/utils/time';

type ChapterRowProps = {
  chapter: Chapter;
  /** The chapter being played right now. */
  active: boolean;
  playing: boolean;
  onPress: () => void;
  disabled?: boolean;
};

/** One chapter: its number, title and start time. The playing chapter is coral. */
export function ChapterRow({ chapter, active, playing, onPress, disabled = false }: ChapterRowProps) {
  const { dimensions, spacing } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={`Chapter ${chapter.index + 1}, ${chapter.title}`}
      accessibilityState={{ selected: active, disabled }}
      style={({ pressed }) => ({
        minHeight: dimensions.listRow.minHeight,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.lg,
        paddingVertical: spacing.sm,
        opacity: pressed ? 0.6 : 1,
      })}>
      <View style={{ width: dimensions.icon.md, alignItems: 'center' }}>
        {active ? (
          <Icon name={playing ? 'pause' : 'play'} size={dimensions.icon.sm - 4} color="accent" />
        ) : (
          <AppText variant="body" color="textSecondary">
            {chapter.index + 1}
          </AppText>
        )}
      </View>
      <AppText variant="bodyLarge" color={active ? 'accent' : 'textPrimary'} numberOfLines={2} style={{ flex: 1 }}>
        {chapter.title}
      </AppText>
      <AppText variant="caption" color="textSecondary">
        {formatClock(chapter.startSec)}
      </AppText>
    </Pressable>
  );
}
