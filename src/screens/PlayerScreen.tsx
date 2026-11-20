import { useRouter } from 'expo-router';
import { ScrollView, View } from 'react-native';

import { ChapterRow } from '@/components/audiobook/ChapterRow';
import { Cover } from '@/components/audiobook/Cover';
import { PlayerControls } from '@/components/player/PlayerControls';
import { SeekBar } from '@/components/player/SeekBar';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { IconButton } from '@/components/ui/IconButton';
import { OptionChips } from '@/components/ui/OptionChips';
import { Screen } from '@/components/ui/Screen';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { usePlayerBook } from '@/hooks/useLibrary';
import { playerService } from '@/services/audio/playerService';
import { usePlayerStore } from '@/store/playerStore';
import { useSettingsStore } from '@/store/settingsStore';
import { useTheme } from '@/theme';
import { PLAYBACK_RATES } from '@/types/audiobook';

/** Subscribes to the position on its own so the rest of the screen stays still. */
function ConnectedSeekBar() {
  const positionSec = usePlayerStore((state) => state.positionSec);
  const durationSec = usePlayerStore((state) => state.durationSec);
  return (
    <SeekBar positionSec={positionSec} durationSec={durationSec} onSeek={(value) => void playerService.seekTo(value)} />
  );
}

/**
 * Full-screen player. The design file has no player screen, so this one is
 * composed from the book screen: same cover, title block, tokens and buttons.
 */
export function PlayerScreen() {
  const router = useRouter();
  const { dimensions, radius, spacing } = useTheme();
  const book = usePlayerBook();
  const chapterIndex = usePlayerStore((state) => state.chapterIndex);
  const isPlaying = usePlayerStore((state) => state.isPlaying);
  const isBuffering = usePlayerStore((state) => state.isBuffering);
  const rate = usePlayerStore((state) => state.rate);
  const error = usePlayerStore((state) => state.error);
  const skipBackSec = useSettingsStore((state) => state.skipBackSec);
  const skipForwardSec = useSettingsStore((state) => state.skipForwardSec);

  const close = (): void => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  const header = (
    <ScreenHeader
      centered
      title="Now Playing"
      left={<IconButton icon="chevron-down" label="Close player" color="icon" onPress={close} />}
      right={
        book ? (
          <IconButton
            icon="book"
            label="Book info"
            color="icon"
            onPress={() => router.push({ pathname: '/book/[id]', params: { id: book.id } })}
          />
        ) : undefined
      }
    />
  );

  if (!book) {
    return (
      <Screen bottomInset>
        {header}
        <View style={{ paddingHorizontal: spacing.screen }}>
          <EmptyState icon="music" title="Nothing is playing" message="Choose a book from your library to start listening.">
            <Button label="Go to Library" variant="accent" onPress={() => router.replace('/library')} />
          </EmptyState>
        </View>
      </Screen>
    );
  }

  const chapter = book.chapters[chapterIndex];
  const hasChapters = book.chapters.length > 1;

  return (
    <Screen bottomInset>
      {header}
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: spacing.screen, paddingBottom: spacing.xl, gap: spacing.component }}>
        <Cover
          uri={book.thumbnailUrl}
          aspectRatio={dimensions.cover.aspectRatio}
          borderRadius={radius.lg}
          style={{ maxWidth: dimensions.player.artworkMaxWidth, alignSelf: 'center' }}
        />

        <View style={{ gap: spacing.xxs }}>
          <AppText variant="title" numberOfLines={2}>
            {book.title}
          </AppText>
          <AppText variant="bodyLarge" color="textSecondary" numberOfLines={1}>
            By {book.author}
          </AppText>
        </View>

        {hasChapters && chapter ? (
          <View style={{ gap: spacing.xxs }}>
            <AppText variant="caption" color="accent">
              Chapter {chapterIndex + 1} of {book.chapters.length}
            </AppText>
            <AppText variant="heading" numberOfLines={2}>
              {chapter.title}
            </AppText>
          </View>
        ) : null}

        {error ? (
          <EmptyState icon="close" tone="error" title="Playback problem" message={error}>
            <Button label="Try Again" variant="outline" onPress={() => playerService.play()} />
            <Button
              label="Change Audio Source"
              variant="outline"
              onPress={() => router.push({ pathname: '/book/[id]', params: { id: book.id, tab: 'audio' } })}
            />
          </EmptyState>
        ) : null}

        <ConnectedSeekBar />

        <PlayerControls
          isPlaying={isPlaying}
          isBuffering={isBuffering}
          skipBackSec={skipBackSec}
          skipForwardSec={skipForwardSec}
          hasPrevious={hasChapters}
          hasNext={chapterIndex < book.chapters.length - 1}
          onToggle={() => playerService.toggle()}
          onPrevious={() => void playerService.previousChapter()}
          onNext={() => void playerService.nextChapter()}
          onSkipBack={() => void playerService.skipBack()}
          onSkipForward={() => void playerService.skipForward()}
        />

        <View style={{ gap: spacing.sm }}>
          <AppText variant="heading">Speed</AppText>
          <OptionChips
            options={PLAYBACK_RATES}
            selected={rate}
            onSelect={(value) => playerService.setRate(value)}
            format={(value) => `${value}x`}
          />
        </View>

        {hasChapters ? (
          <View style={{ gap: spacing.md }}>
            <AppText variant="heading">Chapters</AppText>
            {book.chapters.map((item) => (
              <ChapterRow
                key={item.id}
                chapter={item}
                active={item.index === chapterIndex}
                playing={isPlaying}
                onPress={() =>
                  item.index === chapterIndex ? playerService.toggle() : void playerService.playChapter(item.index)
                }
              />
            ))}
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
