import { useLocalSearchParams } from 'expo-router';
import { ArrowLeft, BookOpen, ChevronDown, Ellipsis } from 'lucide-react-native';

import { PlayerDock } from '@/components/player/PlayerDock';
import { TranscriptReader } from '@/components/player/TranscriptReader';
import { Box } from '@/components/ui/box';
import { Button, ButtonIcon } from '@/components/ui/button';
import { Center } from '@/components/ui/center';
import { Heading } from '@/components/ui/heading';
import { HStack } from '@/components/ui/hstack';
import { Icon } from '@/components/ui/icon';
import { Pressable } from '@/components/ui/pressable';
import { SafeAreaView } from '@/components/ui/safe-area-view';
import { Text } from '@/components/ui/text';
import { readerColors } from '@/constants/readerColors';
import { useBookPlayer } from '@/hooks/useBookPlayer';
import { useBook } from '@/hooks/useLibrary';
import { useReaderStyle } from '@/hooks/useReaderStyle';

import { useBookSheets } from './BookSheets';
import { useGoBack } from './useGoBack';

/**
 * Read along (Figma "Text"): the text of the chapter being played, with the
 * player controls under it. The chapter title opens the chapter list, and
 * "…" opens search, the chapters, the text settings and the book options.
 */
export function ReaderScreen() {
  const goBack = useGoBack();
  const { page } = useReaderStyle();
  const { id } = useLocalSearchParams<{ id: string }>();
  const book = useBook(id);
  const player = useBookPlayer(book);
  const { open, sheet } = useBookSheets(book);

  if (!book) {
    return (
      <SafeAreaView className="flex-1 bg-background">
        <HStack className="px-4 pt-2">
          <Button size="icon" className="h-12 w-12 rounded-full" onPress={goBack} accessibilityLabel="Back">
            <ButtonIcon as={ArrowLeft} className="h-6 w-6" />
          </Button>
        </HStack>
        <Center className="flex-1 gap-2">
          <Box className="mb-1 h-16 w-16 items-center justify-center rounded-full bg-muted">
            <Icon as={BookOpen} size="xl" />
          </Box>
          <Heading size="lg" className="font-heading font-normal">
            Book not found
          </Heading>
        </Center>
      </SafeAreaView>
    );
  }

  const chapter = book.chapters.length > 1 ? book.chapters[player.chapterIndex] : undefined;
  // The page keeps its own colors whatever the app theme, so the header follows the page.
  const roundButton = page.dark
    ? { backgroundColor: readerColors.darkText, iconColor: readerColors.ink }
    : { backgroundColor: readerColors.ink, iconColor: readerColors.white };

  const headerButton = (icon: typeof ArrowLeft, label: string, onPress: () => void) => (
    <Button size="icon" className="h-12 w-12 rounded-full" style={{ backgroundColor: roundButton.backgroundColor }} onPress={onPress} accessibilityLabel={label}>
      <ButtonIcon as={icon} className="h-6 w-6" style={{ color: roundButton.iconColor }} />
    </Button>
  );

  return (
    <SafeAreaView edges={['top']} className="flex-1" style={{ backgroundColor: page.background }}>
      <HStack className="items-center gap-3 px-4 pb-6 pt-2">
        {headerButton(ArrowLeft, 'Back', goBack)}
        <Pressable
          onPress={() => open('chapters')}
          hitSlop={10}
          accessibilityLabel={`Chapter ${player.chapterIndex + 1}. Choose a chapter`}
          className="flex-1 flex-row items-center justify-center gap-1 data-[active=true]:opacity-60">
          <Text className="shrink font-label" style={{ color: page.text }} numberOfLines={1}>
            {chapter ? `${chapter.index + 1} · ${chapter.title}` : book.title}
          </Text>
          <Icon as={ChevronDown} size="sm" style={{ color: page.text }} />
        </Pressable>
        {headerButton(Ellipsis, 'Search, chapters, text settings and options', () => open('reader'))}
      </HStack>
      <TranscriptReader book={book} />
      <PlayerDock book={book} scope="chapter" page={page.dark ? 'dark' : 'light'} onChapters={() => open('chapters')} />
      {sheet}
    </SafeAreaView>
  );
}
