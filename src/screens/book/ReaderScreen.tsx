import { useLocalSearchParams } from 'expo-router';
import { Pressable } from 'react-native';

import { PlayerDock } from '@/components/player/PlayerDock';
import { TranscriptReader } from '@/components/player/TranscriptReader';
import { AppText } from '@/components/ui/AppText';
import { EmptyState } from '@/components/ui/EmptyState';
import { Icon } from '@/components/ui/Icon';
import { RoundIconButton } from '@/components/ui/RoundIconButton';
import { Screen } from '@/components/ui/Screen';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { useBookPlayer } from '@/hooks/useBookPlayer';
import { useBook } from '@/hooks/useLibrary';
import { useReaderStyle } from '@/hooks/useReaderStyle';
import { useTheme } from '@/theme';

import { useBookSheets } from './BookSheets';
import { useGoBack } from './useGoBack';

/**
 * Read along (Figma "Text"): the text of the chapter being played, with the
 * player controls under it. The chapter title opens the chapter list, and
 * "…" opens the chapters, the text settings and the book options.
 */
export function ReaderScreen() {
  const goBack = useGoBack();
  const { dimensions, spacing } = useTheme();
  const { page } = useReaderStyle();
  const { id } = useLocalSearchParams<{ id: string }>();
  const book = useBook(id);
  const player = useBookPlayer(book);
  const { open, sheet } = useBookSheets(book);

  if (!book) {
    return (
      <Screen>
        <ScreenHeader left={<RoundIconButton icon="arrow-left" label="Back" onPress={goBack} />} />
        <EmptyState icon="book" title="Book not found" />
      </Screen>
    );
  }

  const hasChapters = book.chapters.length > 1;
  const chapter = hasChapters ? book.chapters[player.chapterIndex] : undefined;
  // The page keeps its own colors whatever the app theme, so the header follows the page.
  const textColor = page.textToken;
  const buttonTone = page.dark ? 'paper' : 'ink';

  const title = (
    <AppText variant="label" color={textColor} numberOfLines={1} style={{ flexShrink: 1 }}>
      {chapter ? `${chapter.index + 1} · ${chapter.title}` : book.title}
    </AppText>
  );

  return (
    <Screen style={{ backgroundColor: page.background }}>
      <ScreenHeader
        left={<RoundIconButton icon="arrow-left" label="Back" tone={buttonTone} onPress={goBack} />}
        center={
          <Pressable
            onPress={() => open('chapters')}
            hitSlop={dimensions.hitSlop}
            accessibilityRole="button"
            accessibilityLabel={`Chapter ${player.chapterIndex + 1}. Choose a chapter`}
            style={({ pressed }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing.xs,
              maxWidth: '100%',
              opacity: pressed ? 0.6 : 1,
            })}>
            {title}
            <Icon name="chevron-down" size={dimensions.icon.sm - 4} color={textColor} />
          </Pressable>
        }
        right={
          <RoundIconButton
            icon="more-horizontal"
            label="Chapters, text settings and options"
            tone={buttonTone}
            onPress={() => open('reader')}
          />
        }
      />
      <TranscriptReader book={book} />
      <PlayerDock book={book} scope="chapter" page={page.dark ? 'dark' : 'light'} onChapters={() => open('chapters')} />
      {sheet}
    </Screen>
  );
}
