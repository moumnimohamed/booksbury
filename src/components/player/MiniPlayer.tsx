import { useRouter } from 'expo-router';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { Cover } from '@/components/audiobook/Cover';
import { AppText } from '@/components/ui/AppText';
import { IconButton } from '@/components/ui/IconButton';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { usePlayerBook } from '@/hooks/useLibrary';
import { playerService } from '@/services/audio/playerService';
import { usePlayerStore } from '@/store/playerStore';
import { useTheme } from '@/theme';
import { progressRatio } from '@/utils/time';

/**
 * Compact player docked above the tab bar. It only reads the player store,
 * so it shows the same state whichever screen is on top.
 */
export function MiniPlayer() {
  const router = useRouter();
  const { colors, dimensions, radius, shadows, spacing } = useTheme();
  const book = usePlayerBook();
  const isPlaying = usePlayerStore((state) => state.isPlaying);
  const isBuffering = usePlayerStore((state) => state.isBuffering);
  const chapterIndex = usePlayerStore((state) => state.chapterIndex);
  const error = usePlayerStore((state) => state.error);
  const ratio = usePlayerStore((state) => progressRatio(state.positionSec, state.durationSec));

  if (!book) return null;
  const chapter = book.chapters[chapterIndex];

  return (
    <View style={{ paddingHorizontal: spacing.screen, paddingBottom: spacing.md, backgroundColor: colors.background }}>
      <View
        style={[
          {
            height: dimensions.miniPlayer.height,
            borderRadius: radius.md,
            backgroundColor: colors.surface,
            overflow: 'hidden',
          },
          shadows.floating,
        ]}>
        <View
          style={{
            flex: 1,
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.md,
            paddingHorizontal: spacing.md,
          }}>
          <Pressable
            onPress={() => router.push('/player')}
            accessibilityRole="button"
            accessibilityLabel={`Now playing ${book.title}. Open player`}
            style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
            <Cover
              uri={book.thumbnailUrl}
              width={dimensions.miniPlayer.artwork}
              height={dimensions.miniPlayer.artwork}
            />
            <View style={{ flex: 1 }}>
              <AppText variant="subheading" numberOfLines={1}>
                {book.title}
              </AppText>
              <AppText variant="caption" color={error ? 'error' : 'textSecondary'} numberOfLines={1}>
                {error ?? chapter?.title ?? book.author}
              </AppText>
            </View>
          </Pressable>
          {isBuffering ? (
            <ActivityIndicator color={colors.primary} />
          ) : (
            <IconButton
              icon={isPlaying ? 'pause' : 'play'}
              label={isPlaying ? 'Pause' : 'Play'}
              color="icon"
              onPress={() => playerService.toggle()}
            />
          )}
          <IconButton icon="close" label="Close player" color="icon" onPress={() => void playerService.stop()} />
        </View>
        <ProgressBar value={ratio} style={{ borderRadius: radius.none }} />
      </View>
    </View>
  );
}
