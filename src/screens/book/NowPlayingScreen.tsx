import { useLocalSearchParams, useRouter } from 'expo-router';
import { AlignLeft, ArrowLeft, BookOpen, ChevronDown, Clock, Ellipsis, List } from 'lucide-react-native';

import { VinylCover } from '@/components/audiobook/VinylCover';
import { PlayerDock } from '@/components/player/PlayerDock';
import { Box } from '@/components/ui/box';
import { Button, ButtonIcon, ButtonText } from '@/components/ui/button';
import { Center } from '@/components/ui/center';
import { Heading } from '@/components/ui/heading';
import { HStack } from '@/components/ui/hstack';
import { Icon } from '@/components/ui/icon';
import { Pressable } from '@/components/ui/pressable';
import { SafeAreaView } from '@/components/ui/safe-area-view';
import { ScrollView } from '@/components/ui/scroll-view';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { useBookPlayer } from '@/hooks/useBookPlayer';
import { useBook, usePlayerBook } from '@/hooks/useLibrary';
import { coverService } from '@/services/cover/coverService';
import { formatDuration } from '@/utils/time';

import { useBookSheets } from './BookSheets';
import { useGoBack } from './useGoBack';

/** The book page, pushed from the library, search or home. */
export function NowPlayingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const book = useBook(id);
  return <NowPlayingView book={book} modal={false} />;
}

/**
 * The player opened from the mini player, as a full-screen page that slides
 * up like Spotify's "Now playing". Close it with the chevron or, on iOS, by
 * swiping down.
 */
export function PlayerModalScreen() {
  const book = usePlayerBook();
  return <NowPlayingView book={book} modal />;
}

type NowPlayingViewProps = {
  book: ReturnType<typeof useBook>;
  /** Shown as a slide-up page: a chevron closes it instead of a back arrow. */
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
  const player = useBookPlayer(book);
  const { open, sheet } = useBookSheets(book);

  const back = (
    <Button size="icon" className="h-12 w-12 rounded-full" onPress={goBack} accessibilityLabel={modal ? 'Close player' : 'Back'}>
      <ButtonIcon as={modal ? ChevronDown : ArrowLeft} className="h-6 w-6" />
    </Button>
  );

  if (!book) {
    return (
      <SafeAreaView className="flex-1 bg-background">
        <HStack className="px-4 pt-2">{back}</HStack>
        <Center className="flex-1 gap-2">
          <Box className="mb-1 h-16 w-16 items-center justify-center rounded-full bg-muted">
            <Icon as={BookOpen} size="xl" />
          </Box>
          <Heading size="lg" className="font-heading font-normal">
            {modal ? 'Nothing is playing' : 'Book not found'}
          </Heading>
          {modal ? null : <Text className="text-muted-foreground">It may have been deleted.</Text>}
        </Center>
      </SafeAreaView>
    );
  }

  const chapter = book.chapters.length > 1 ? book.chapters[player.chapterIndex] : undefined;
  const length = player.durationSec > 0 ? formatDuration(player.durationSec) : null;

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-background">
      <HStack className="items-center gap-3 px-4 pt-2">
        {back}
        <Text className="flex-1 text-center font-label" numberOfLines={1} accessibilityRole="header">
          {modal || player.isPlaying ? 'Now playing' : 'Details'}
        </Text>
        <Button size="icon" className="h-12 w-12 rounded-full" onPress={() => open('options')} accessibilityLabel="More options">
          <ButtonIcon as={Ellipsis} className="h-6 w-6" />
        </Button>
      </HStack>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerClassName="grow justify-center gap-6 px-4 pb-6 pt-6">
        <VinylCover uri={coverService.resolveUri(book)} spinning={player.isPlaying} />

        <VStack className="items-center gap-3">
          <HStack className="flex-wrap justify-center gap-4">
            {length ? (
              <HStack className="items-center gap-1.5">
                <Icon as={Clock} size="md" className="text-brand" />
                <Text>{length}</Text>
              </HStack>
            ) : null}
            {book.chapters.length > 1 ? (
              <HStack className="items-center gap-1.5">
                <Icon as={List} size="md" className="text-brand" />
                <Text>{book.chapters.length} chapters</Text>
              </HStack>
            ) : null}
          </HStack>
          <Heading size="xl" className="text-center font-heading font-normal" numberOfLines={2}>
            {book.title}
          </Heading>
          <Text className="text-center" numberOfLines={1}>
            {book.author}
          </Text>
          {chapter ? (
            <Pressable
              onPress={() => open('chapters')}
              hitSlop={8}
              accessibilityLabel={`Chapter ${chapter.index + 1}, ${chapter.title}. Choose a chapter`}
              className="max-w-full flex-row items-center gap-1 data-[active=true]:opacity-60">
              <Text size="sm" className="shrink text-muted-foreground" numberOfLines={1}>
                Chapter {chapter.index + 1} · {chapter.title}
              </Text>
              <Icon as={ChevronDown} size="xs" className="text-muted-foreground" />
            </Pressable>
          ) : null}
          <Button variant="secondary" size="sm" className="rounded-full" onPress={() => router.push({ pathname: '/book/[id]/read', params: { id: book.id } })}>
            <ButtonIcon as={AlignLeft} />
            <ButtonText>Read along</ButtonText>
          </Button>
        </VStack>
      </ScrollView>
      <PlayerDock book={book} onChapters={() => open('chapters')} />
      {sheet}
    </SafeAreaView>
  );
}
