import { Pause, Play } from 'lucide-react-native';

import { Box } from '@/components/ui/box';
import { Icon } from '@/components/ui/icon';
import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';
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
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={`Chapter ${chapter.index + 1}, ${chapter.title}`}
      accessibilityState={{ selected: active, disabled }}
      className="min-h-14 flex-row items-center gap-4 py-2 data-[active=true]:opacity-60">
      <Box className="w-6 items-center">
        {active ? (
          <Icon as={playing ? Pause : Play} size="sm" className="text-brand" />
        ) : (
          <Text size="sm" className="text-muted-foreground">
            {chapter.index + 1}
          </Text>
        )}
      </Box>
      <Text className={`flex-1 ${active ? 'text-brand' : 'text-foreground'}`} numberOfLines={2}>
        {chapter.title}
      </Text>
      <Text size="xs" className="text-muted-foreground">
        {formatClock(chapter.startSec)}
      </Text>
    </Pressable>
  );
}
