import { useRouter } from 'expo-router';
import { Pause, Play } from 'lucide-react-native';

import { Cover } from '@/components/audiobook/Cover';
import { Box } from '@/components/ui/box';
import { HStack } from '@/components/ui/hstack';
import { Icon } from '@/components/ui/icon';
import { Pressable } from '@/components/ui/pressable';
import { Spinner } from '@/components/ui/spinner';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { layout } from '@/constants/layout';
import { useTabBarBottom } from '@/hooks/useBottomSpace';
import { usePlayerBook } from '@/hooks/useLibrary';
import { useThemeColor } from '@/hooks/useThemeColor';
import { playerService } from '@/services/audio/playerService';
import { coverService } from '@/services/cover/coverService';
import { usePlayerStore } from '@/store/playerStore';
import { progressRatio } from '@/utils/time';

/**
 * Dark pill floating above the tab bar while a book is loaded. Tap it to open
 * the player. Long-press it to stop playback and hide it.
 */
export function MiniPlayer() {
  const router = useRouter();
  const bottom = useTabBarBottom();
  const brand = useThemeColor('brand');
  const book = usePlayerBook();
  const isPlaying = usePlayerStore((state) => state.isPlaying);
  const isBuffering = usePlayerStore((state) => state.isBuffering);
  const chapterIndex = usePlayerStore((state) => state.chapterIndex);
  const error = usePlayerStore((state) => state.error);
  const ratio = usePlayerStore((state) => progressRatio(state.positionSec, state.durationSec));

  if (!book) return null;
  const chapter = book.chapters.length > 1 ? book.chapters[chapterIndex] : undefined;

  return (
    <Box
      className="absolute overflow-hidden rounded-2xl bg-bar shadow-xl"
      style={{
        left: layout.tabBarSide,
        right: layout.tabBarSide,
        bottom: bottom + layout.tabBarHeight + layout.tabBarGap,
        height: layout.miniPlayerHeight,
      }}>
      <HStack className="flex-1 items-center gap-3 px-3">
        <Pressable
          onPress={() => router.navigate('/player')}
          onLongPress={() => void playerService.stop()}
          accessibilityLabel={`Now playing ${book.title}. Open player`}
          accessibilityHint="Long-press to stop playback"
          className="flex-1 flex-row items-center gap-3">
          <Cover uri={coverService.resolveUri(book)} width={44} height={44} rounded="rounded" />
          <VStack className="flex-1">
            <Text className="font-label text-bar-foreground" numberOfLines={1}>
              {book.title}
            </Text>
            <Text size="sm" className={error ? 'text-destructive' : 'text-bar-muted'} numberOfLines={1}>
              {error ?? chapter?.title ?? book.author}
            </Text>
          </VStack>
        </Pressable>
        <Pressable
          onPress={() => playerService.toggle()}
          hitSlop={10}
          accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
          className={`h-11 w-11 items-center justify-center rounded-full ${isPlaying ? 'bg-bar-foreground' : 'bg-brand'}`}>
          {isBuffering ? (
            <Spinner color={isPlaying ? brand : '#FFFFFF'} />
          ) : (
            <Icon as={isPlaying ? Pause : Play} size="lg" className={isPlaying ? 'text-brand' : 'text-brand-foreground'} />
          )}
        </Pressable>
      </HStack>
      <Box className="h-0.5 bg-bar-muted/40" />
      <Box className="absolute bottom-0 left-0 h-0.5 bg-brand" style={{ width: `${ratio * 100}%` }} />
    </Box>
  );
}
