import Pause from 'lucide-react-native/icons/pause';
import Play from 'lucide-react-native/icons/play';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/ui/Icon';
import { Tap } from '@/components/ui/Tap';
import { Text } from '@/components/ui/Text';
import { useAudience } from '@/hooks/useAudience';
import { space } from '@/theme/tokens';
import type { Chapter } from '@/types/audiobook';
import { formatClock } from '@/utils/time';

const styles = StyleSheet.create({
  number: { width: space[5], alignItems: 'center' },
});

type ChapterRowProps = {
  /** A chapter of a text book has no start time: the row then shows none. */
  chapter: Pick<Chapter, 'index' | 'title'> & { startSec?: number };
  /** The chapter being played right now. */
  active: boolean;
  playing: boolean;
  onPress: () => void;
  disabled?: boolean;
};

/**
 * One chapter: its number, title and start time. The chapter being played
 * sits on a neutral surface with a play or pause icon in place of its number.
 */
export const ChapterRow = ({ chapter, active, playing, onPress, disabled = false }: ChapterRowProps) => {
  const { t } = useTranslation();
  const { touch } = useAudience();
  return (
    <Tap
      row
      align="center"
      gap={3}
      px={3}
      py={2}
      radius="md"
      bg={active ? 'surface100' : undefined}
      pressedBg="surface200"
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={t('book.chapterLabel', { number: chapter.index + 1, title: chapter.title })}
      accessibilityState={{ selected: active, disabled }}
      style={{ minHeight: touch + space[2] }}>
      <View style={styles.number}>
        {active ? (
          <Icon as={playing ? Pause : Play} size={16} color="sunText" filled />
        ) : (
          <Text variant="label" color="inkSubtle">
            {chapter.index + 1}
          </Text>
        )}
      </View>
      <Text flex color={active ? 'sunText' : 'ink'} numberOfLines={2}>
        {chapter.title}
      </Text>
      {chapter.startSec !== undefined && (
        <Text variant="caption" color="inkSubtle">
          {formatClock(chapter.startSec)}
        </Text>
      )}
    </Tap>
  );
};
