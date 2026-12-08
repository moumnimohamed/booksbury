import { useRouter } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Cover } from '@/components/audiobook/Cover';
import { Glass } from '@/components/ui/Glass';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Tap } from '@/components/ui/Tap';
import { Text } from '@/components/ui/Text';
import { layout } from '@/constants/layout';
import { useTabBarBottom } from '@/hooks/useBottomSpace';
import { usePlayerBook } from '@/hooks/useLibrary';
import { playerService } from '@/services/audio/playerService';
import { coverService } from '@/services/cover/coverService';
import { usePlayerStore } from '@/store/playerStore';
import { requireAccount } from '@/store/authStore';
import { radius, space } from '@/theme/tokens';
import { progressRatio } from '@/utils/time';

import { PlayButton } from './PlayButton';

const COVER_SIZE = 44;
const ACCESSORY_COVER_SIZE = 32;
const PLAY_SIZE = 44;
const ACCESSORY_PLAY_SIZE = 36;
const PROGRESS_HEIGHT = 2;

const styles = StyleSheet.create({
  bar: { position: 'absolute', left: layout.tabBarSide, right: layout.tabBarSide },
  content: { flexDirection: 'row', alignItems: 'center', gap: space[3], height: layout.miniPlayerHeight, paddingHorizontal: space[3] },
  titles: { flex: 1 },
  // Inset by the corner radius: the rounded corners would cut the ends of the line.
  progress: { position: 'absolute', left: radius.lg, right: radius.lg, bottom: space[1] },
  accessory: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space[3], paddingHorizontal: space[4] },
});

/**
 * Glass bar floating above the tab bar while a book is loaded. Tap it to open
 * the player. Long-press it to stop playback and hide it.
 */
export const MiniPlayer = () => {
  const { t } = useTranslation();
  const router = useRouter();
  const bottom = useTabBarBottom();
  const book = usePlayerBook();
  const isPlaying = usePlayerStore((state) => state.isPlaying);
  const isBuffering = usePlayerStore((state) => state.isBuffering);
  const chapterIndex = usePlayerStore((state) => state.chapterIndex);
  const playbackError = usePlayerStore((state) => state.playbackError);
  const ratio = usePlayerStore((state) => progressRatio(state.positionSec, state.durationSec));

  if (!book) return null;
  const chapter = book.chapters.length > 1 ? book.chapters[chapterIndex] : undefined;

  return (
    <Glass radius="lg" contentStyle={styles.content} style={[styles.bar, { bottom: bottom + layout.tabBarHeight + layout.tabBarGap }]}>
      <Tap
        row
        flex
        align="center"
        gap={3}
        onPress={() => router.navigate('/player')}
        onLongPress={() => void playerService.stop()}
        accessibilityLabel={t('player.nowPlaying', { title: book.title })}
        accessibilityHint={t('player.stopHint')}>
        <Cover uri={coverService.resolveUri(book)} width={COVER_SIZE} height={COVER_SIZE} radius="sm" />
        <View style={styles.titles}>
          <Text variant="label" numberOfLines={1}>
            {book.title}
          </Text>
          <Text variant="caption" color={playbackError ? 'danger' : 'inkMuted'} numberOfLines={1}>
            {playbackError ?? chapter?.title ?? book.author}
          </Text>
        </View>
      </Tap>
      {/* Ink, not yellow: the active tab right under it is the yellow of this area. */}
      <PlayButton
        variant="ink"
        size={PLAY_SIZE}
        isPlaying={isPlaying}
        isBuffering={isBuffering}
        onPress={() => requireAccount(t('player.signInToListen'), () => playerService.toggle())}
      />
      <ProgressBar value={ratio} height={PROGRESS_HEIGHT} accessibilityLabel={t('player.listeningProgress')} style={styles.progress} />
    </Glass>
  );
};

/**
 * The mini player inside the iOS 26 glass bottom accessory, above the native
 * tab bar. The system draws the glass capsule, so this is only its content.
 * When the tab bar shrinks on scroll, the accessory moves inline next to it
 * and shows the title and the play button only.
 */
export const MiniPlayerAccessory = () => {
  const { t } = useTranslation();
  const router = useRouter();
  const placement = NativeTabs.BottomAccessory.usePlacement();
  const book = usePlayerBook();
  const isPlaying = usePlayerStore((state) => state.isPlaying);
  const isBuffering = usePlayerStore((state) => state.isBuffering);
  const chapterIndex = usePlayerStore((state) => state.chapterIndex);
  const playbackError = usePlayerStore((state) => state.playbackError);

  if (!book) return null;
  const chapter = book.chapters.length > 1 ? book.chapters[chapterIndex] : undefined;
  const isInline = placement === 'inline';

  return (
    <View style={styles.accessory}>
      <Tap
        row
        flex
        align="center"
        gap={3}
        onPress={() => router.navigate('/player')}
        onLongPress={() => void playerService.stop()}
        accessibilityLabel={t('player.nowPlaying', { title: book.title })}
        accessibilityHint={t('player.stopHint')}>
        {!isInline && <Cover uri={coverService.resolveUri(book)} width={ACCESSORY_COVER_SIZE} height={ACCESSORY_COVER_SIZE} radius="sm" />}
        <View style={styles.titles}>
          <Text variant="label" numberOfLines={1}>
            {book.title}
          </Text>
          {!isInline && (
            <Text variant="caption" color={playbackError ? 'danger' : 'inkMuted'} numberOfLines={1}>
              {playbackError ?? chapter?.title ?? book.author}
            </Text>
          )}
        </View>
      </Tap>
      <PlayButton
        variant="plain"
        size={ACCESSORY_PLAY_SIZE}
        isPlaying={isPlaying}
        isBuffering={isBuffering}
        onPress={() => requireAccount(t('player.signInToListen'), () => playerService.toggle())}
      />
    </View>
  );
};
