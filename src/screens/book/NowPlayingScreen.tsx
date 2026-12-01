import { useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';

import { VinylCover } from '@/components/audiobook/VinylCover';
import { PlayerDock } from '@/components/player/PlayerDock';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Icon, type IconName } from '@/components/ui/Icon';
import { RoundIconButton } from '@/components/ui/RoundIconButton';
import { Screen } from '@/components/ui/Screen';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { useBookPlayer } from '@/hooks/useBookPlayer';
import { useBook, usePlayerBook } from '@/hooks/useLibrary';
import { coverService } from '@/services/cover/coverService';
import { useTheme } from '@/theme';
import { formatDuration } from '@/utils/time';

import { useBookSheets } from './BookSheets';
import { useGoBack } from './useGoBack';

function Fact({ icon, label }: { icon: IconName; label: string }) {
  const { dimensions, spacing } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs + 2 }}>
      <Icon name={icon} size={dimensions.icon.sm - 2} color="accent" />
      <AppText variant="body">{label}</AppText>
    </View>
  );
}

/** The book page, pushed from the library, search or home. */
export function NowPlayingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const book = useBook(id);
  return <NowPlayingView book={book} modal={false} />;
}

/**
 * The player opened from the mini player, as a full-screen modal that slides
 * up like Spotify's "Now playing". Close it with the chevron or, on iOS, by
 * swiping down.
 */
export function PlayerModalScreen() {
  const book = usePlayerBook();
  return <NowPlayingView book={book} modal />;
}

type NowPlayingViewProps = {
  book: ReturnType<typeof useBook>;
  /** Shown as a modal: a chevron closes it instead of a back arrow. */
  modal: boolean;
};

/**
 * Player and book details in one screen (Figma "Details"): the cover on a
 * record, a few facts, the title, then the waveform and transport bar.
 * Everything else lives behind the "…" button.
 */
function NowPlayingView({ book, modal }: NowPlayingViewProps) {
  const router = useRouter();
  const goBack = useGoBack();
  const { spacing } = useTheme();
  const player = useBookPlayer(book);
  const { open, sheet } = useBookSheets(book);

  if (!book) {
    return (
      <Screen>
        <ScreenHeader left={<RoundIconButton icon={modal ? 'chevron-down' : 'arrow-left'} label="Close" onPress={goBack} />} />
        <EmptyState icon="book" title={modal ? 'Nothing is playing' : 'Book not found'} message={modal ? undefined : 'It may have been deleted.'} />
      </Screen>
    );
  }

  const chapter = book.chapters.length > 1 ? book.chapters[player.chapterIndex] : undefined;
  const length = player.durationSec > 0 ? formatDuration(player.durationSec) : null;

  return (
    <Screen>
      <ScreenHeader
        title={modal || player.isPlaying ? 'Now playing' : 'Details'}
        left={
          <RoundIconButton
            icon={modal ? 'chevron-down' : 'arrow-left'}
            label={modal ? 'Close player' : 'Back'}
            onPress={goBack}
          />
        }
        right={
          <RoundIconButton
            icon="more-horizontal"
            label="More options"
            onPress={() => open('options')}
          />
        }
      />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingHorizontal: spacing.screen, paddingBottom: spacing.xl, gap: spacing.xl }}>
        <VinylCover uri={coverService.resolveUri(book)} spinning={player.isPlaying} />

        <View style={{ alignItems: 'center', gap: spacing.md }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.lg }}>
            {length ? <Fact icon="clock" label={length} /> : null}
            {book.chapters.length > 1 ? <Fact icon="list" label={`${book.chapters.length} chapters`} /> : null}
          </View>
          <AppText variant="title" align="center" numberOfLines={2}>
            {book.title}
          </AppText>
          <AppText variant="body" align="center" numberOfLines={1}>
            {book.author}
          </AppText>
          {chapter ? (
            <Pressable
              onPress={() => open('chapters')}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={`Chapter ${chapter.index + 1}, ${chapter.title}. Choose a chapter`}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, maxWidth: '100%', opacity: pressed ? 0.6 : 1 })}>
              <AppText variant="caption" color="textSecondary" numberOfLines={1} style={{ flexShrink: 1 }}>
                Chapter {chapter.index + 1} · {chapter.title}
              </AppText>
              <Icon name="chevron-down" size={14} color="textSecondary" />
            </Pressable>
          ) : null}
          <Button
            label="Read along"
            icon="text"
            variant="secondary"
            size="compact"
            onPress={() => router.push({ pathname: '/book/[id]/read', params: { id: book.id } })}
          />
        </View>
      </ScrollView>
      <PlayerDock book={book} onChapters={() => open('chapters')} />
      {sheet}
    </Screen>
  );
}
