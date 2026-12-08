import { useLocalSearchParams } from 'expo-router';
import BookOpen from 'lucide-react-native/icons/book-open';
import Ellipsis from 'lucide-react-native/icons/ellipsis';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Cover } from '@/components/audiobook/Cover';
import { AudioPlayer } from '@/components/player/AudioPlayer';
import { RedFilter } from '@/components/player/RedFilter';
import { TranscriptReader } from '@/components/player/TranscriptReader';
import { Box } from '@/components/ui/Box';
import { Icon } from '@/components/ui/Icon';
import { Screen } from '@/components/ui/Screen';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Text } from '@/components/ui/Text';
import { layout } from '@/constants/layout';
import { useBookPlayer } from '@/hooks/useBookPlayer';
import { useBook, usePlayerBook } from '@/hooks/useLibrary';
import { useReaderStyle } from '@/hooks/useReaderStyle';
import { useTheme } from '@/hooks/useTheme';
import { coverService } from '@/services/cover/coverService';
import { space } from '@/theme/tokens';
import type { Audiobook } from '@/types/audiobook';

import { useBookSheets } from './useBookSheets';

const COVER_WIDTH = 44;
const EMPTY_ICON_SIZE = 64;

const styles = StyleSheet.create({
  titles: { flex: 1 },
  transcript: { flex: 1 },
  player: { position: 'absolute', left: space[4], right: space[4] },
  emptyIcon: { width: EMPTY_ICON_SIZE, height: EMPTY_ICON_SIZE, marginBottom: space[1] },
});

/** The page of a book, pushed from the library, search or home. */
export const PlayerScreen = () => {
  const { id } = useLocalSearchParams<{ id: string }>();
  const book = useBook(id);
  return <PlayerView book={book} isModal={false} />;
};

/**
 * The player opened from the mini player, as a full-screen page that slides
 * up like Spotify's "Now playing". Close it with the chevron or, on iOS, by
 * swiping down.
 */
export const PlayerModalScreen = () => {
  const book = usePlayerBook();
  return <PlayerView book={book} isModal />;
};

type PlayerViewProps = {
  book: Audiobook | undefined;
  /** Shown as a slide-up page: a chevron closes it instead of a back arrow. */
  isModal: boolean;
};

/**
 * Listening and reading in one screen: the book in one line, the text of the
 * chapter being played, and the glass audio player floating over it.
 * Everything else lives behind the "…" button.
 */
const PlayerView = ({ book, isModal }: PlayerViewProps) => {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { isDark } = useTheme();
  const { page } = useReaderStyle();
  const player = useBookPlayer(book);
  const { open, sheet } = useBookSheets(book);
  const [playerHeight, setPlayerHeight] = useState(0);
  const leading = isModal ? 'collapse' : 'back';

  if (!book) {
    return (
      <Screen header={<ScreenHeader leading={leading} />}>
        <Box flex center gap={2} px={6}>
          <Box center bg="surface100" radius="pill" style={styles.emptyIcon}>
            <Icon as={BookOpen} size={28} />
          </Box>
          <Text variant="headline" align="center">
            {isModal ? t('book.nothingPlaying') : t('book.notFoundTitle')}
          </Text>
          {!isModal && (
            <Text color="inkMuted" align="center">
              {t('book.notFoundBody')}
            </Text>
          )}
        </Box>
      </Screen>
    );
  }

  const hasChapters = book.chapters.length > 1;
  const playerBottom = Math.max(insets.bottom, space[4]);

  return (
    // The page keeps its own colours whatever the app theme, so the header follows the page.
    <Screen
      safeBottom={false}
      backgroundColor={page.background}
      header={
        <ScreenHeader
          title={hasChapters ? t('book.chapterOf', { current: player.chapterIndex + 1, total: book.chapters.length }) : book.title}
          leading={leading}
          tint={{ background: page.background, text: page.text }}
          actions={[{ icon: Ellipsis, sf: 'ellipsis', label: t('book.moreOptions'), onPress: () => open('options') }]}
        />
      }>
      <Box row align="center" gap={3} px={4} pt={1} pb={3}>
        <Cover
          uri={coverService.resolveUri(book)}
          fill={coverService.isThumbnail(book) ? 'blur' : 'crop'}
          width={COVER_WIDTH}
          aspectRatio={layout.coverAspectRatio}
          radius="sm"
        />
        <View style={styles.titles}>
          <Text variant="headline" numberOfLines={1} style={{ color: page.text }}>
            {book.title}
          </Text>
          <Text numberOfLines={1} style={{ color: page.muted }}>
            {book.author}
          </Text>
        </View>
      </Box>

      <View style={styles.transcript}>
        <TranscriptReader book={book} bottomInset={playerHeight + playerBottom} />
      </View>

      <View style={[styles.player, { bottom: playerBottom }]} onLayout={(event: LayoutChangeEvent) => setPlayerHeight(event.nativeEvent.layout.height)}>
        <AudioPlayer book={book} scope="chapter" strong={page.isDark !== isDark} onChapters={() => open('chapters')} />
      </View>
      <RedFilter />
      {sheet}
    </Screen>
  );
};
