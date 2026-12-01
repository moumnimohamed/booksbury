import { useRouter } from 'expo-router';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { Cover } from '@/components/audiobook/Cover';
import { AppText } from '@/components/ui/AppText';
import { Icon } from '@/components/ui/Icon';
import { useTabBarBottom } from '@/hooks/useBottomSpace';
import { usePlayerBook } from '@/hooks/useLibrary';
import { playerService } from '@/services/audio/playerService';
import { coverService } from '@/services/cover/coverService';
import { usePlayerStore } from '@/store/playerStore';
import { useTheme } from '@/theme';
import { progressRatio } from '@/utils/time';

/**
 * Dark pill floating above the tab bar while a book is loaded. Tap it to open
 * the player. Long-press it to stop playback and hide it.
 */
export function MiniPlayer() {
  const router = useRouter();
  const { colors, dimensions, radius, shadows, spacing } = useTheme();
  const bottom = useTabBarBottom();
  const book = usePlayerBook();
  const isPlaying = usePlayerStore((state) => state.isPlaying);
  const isBuffering = usePlayerStore((state) => state.isBuffering);
  const chapterIndex = usePlayerStore((state) => state.chapterIndex);
  const error = usePlayerStore((state) => state.error);
  const ratio = usePlayerStore((state) => progressRatio(state.positionSec, state.durationSec));

  if (!book) return null;
  const chapter = book.chapters.length > 1 ? book.chapters[chapterIndex] : undefined;
  const buttonSide = dimensions.miniPlayer.artwork;

  return (
    <View
      style={[
        {
          position: 'absolute',
          left: dimensions.tabBar.sideInset,
          right: dimensions.tabBar.sideInset,
          bottom: bottom + dimensions.tabBar.height + dimensions.tabBar.bottomGap,
          height: dimensions.miniPlayer.height,
          borderRadius: radius.lg,
          backgroundColor: colors.bar,
          overflow: 'hidden',
        },
        shadows.floating,
      ]}>
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.sm + spacing.xs }}>
        <Pressable
          onPress={() => router.navigate('/player')}
          onLongPress={() => void playerService.stop()}
          accessibilityRole="button"
          accessibilityLabel={`Now playing ${book.title}. Open player`}
          accessibilityHint="Long-press to stop playback"
          accessibilityActions={[{ name: 'longpress', label: 'Stop playback' }]}
          onAccessibilityAction={() => void playerService.stop()}
          style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
          <Cover
            uri={coverService.resolveUri(book)}
            width={dimensions.miniPlayer.artwork}
            height={dimensions.miniPlayer.artwork}
            borderRadius={radius.xs}
          />
          <View style={{ flex: 1 }}>
            <AppText variant="label" color="textOnBar" numberOfLines={1}>
              {book.title}
            </AppText>
            <AppText variant="caption" color={error ? 'error' : 'iconOnBarMuted'} numberOfLines={1}>
              {error ?? chapter?.title ?? book.author}
            </AppText>
          </View>
        </Pressable>
        <Pressable
          onPress={() => playerService.toggle()}
          accessibilityRole="button"
          accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
          hitSlop={dimensions.hitSlop}
          style={({ pressed }) => ({
            width: buttonSide,
            height: buttonSide,
            borderRadius: radius.pill,
            backgroundColor: isPlaying ? colors.textOnBar : colors.accent,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: pressed ? 0.8 : 1,
          })}>
          {isBuffering ? (
            <ActivityIndicator color={isPlaying ? colors.accent : colors.textOnAccent} />
          ) : (
            <Icon name={isPlaying ? 'pause' : 'play'} size={dimensions.icon.sm} color={isPlaying ? 'accent' : 'textOnAccent'} />
          )}
        </Pressable>
      </View>
      <View style={{ height: 2, backgroundColor: colors.iconOnBarMuted, opacity: 0.35 }} />
      <View style={{ position: 'absolute', left: 0, bottom: 0, height: 2, width: `${ratio * 100}%`, backgroundColor: colors.accent }} />
    </View>
  );
}
