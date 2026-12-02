import { useRouter } from 'expo-router';
import { Play, Plus } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';

import { BookCard } from '@/components/audiobook/BookCard';
import { Box } from '@/components/ui/box';
import { Button, ButtonIcon, ButtonText } from '@/components/ui/button';
import { Center } from '@/components/ui/center';
import { Heading } from '@/components/ui/heading';
import { HStack } from '@/components/ui/hstack';
import { Icon } from '@/components/ui/icon';
import { Pressable } from '@/components/ui/pressable';
import { SafeAreaView } from '@/components/ui/safe-area-view';
import { ScrollView } from '@/components/ui/scroll-view';
import { Spinner } from '@/components/ui/spinner';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { DEFAULT_GENRE_KEYS, genreByKey } from '@/constants/categories';
import { layout } from '@/constants/layout';
import { useAddVideo } from '@/hooks/useAddVideo';
import { useBottomSpace } from '@/hooks/useBottomSpace';
import { useGenreVideos } from '@/hooks/useGenreVideos';
import { useBooks } from '@/hooks/useLibrary';
import { coverService } from '@/services/cover/coverService';
import { useFlashcardStore } from '@/store/flashcardStore';
import { useProgressStore } from '@/store/progressStore';
import { useSettingsStore } from '@/store/settingsStore';
import { progressRatio } from '@/utils/time';

const ALL = 'all';

function partOfDay(hour: number): string {
  if (hour < 12) return 'morning';
  if (hour < 18) return 'afternoon';
  return 'evening';
}

/** Section title with "See all", then a horizontal row of book cards. */
function shelf(title: string, children: ReactNode, onSeeAll?: () => void) {
  return (
    <VStack className="gap-3">
      <HStack className="items-center justify-between px-4">
        <Heading size="lg" className="font-heading font-normal">
          {title}
        </Heading>
        {onSeeAll ? (
          <Button variant="link" size="sm" onPress={onSeeAll} accessibilityLabel={`See all ${title}`}>
            <ButtonText className="text-brand">See all</ButtonText>
          </Button>
        ) : null}
      </HStack>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-[18px] px-4 pb-3">
        {children}
      </ScrollView>
    </VStack>
  );
}

/** A row of YouTube audiobooks for one genre. Tapping a book adds it to the library. */
function GenreShelf({ genreKey, onSeeAll }: { genreKey: string; onSeeAll: () => void }) {
  const { state, retry } = useGenreVideos(genreKey);
  const { addVideo, addingId } = useAddVideo();
  const genre = genreByKey(genreKey);
  if (!genre) return null;

  const cardHeight = layout.bookCardWidth / layout.coverAspectRatio;
  let content: ReactNode;
  if (state.status === 'error') {
    content = (
      <Center style={{ height: cardHeight }}>
        <Button variant="secondary" size="sm" className="rounded-full" onPress={retry}>
          <ButtonText>Try again</ButtonText>
        </Button>
      </Center>
    );
  } else if (state.status !== 'success') {
    content = (
      <Center style={{ height: cardHeight, width: layout.bookCardWidth }}>
        <Spinner />
      </Center>
    );
  } else if (state.data.length === 0) {
    content = <Text className="py-6 text-muted-foreground">Nothing found.</Text>;
  } else {
    content = state.data
      .slice(0, 10)
      .map((video) => (
        <BookCard
          key={video.videoId}
          title={video.title}
          author={video.author}
          coverUri={video.thumbnailUrl}
          onPress={() => void addVideo(video)}
          loading={addingId === video.videoId}
        />
      ));
  }

  return shelf(genre.label, content, onSeeAll);
}

/** Home (Figma "Main" frame): greeting, genre chips, the books in progress and one row per genre. */
export function HomeScreen() {
  const router = useRouter();
  const bottomSpace = useBottomSpace();
  const books = useBooks();
  const progress = useProgressStore((state) => state.progress);
  const cardCount = useFlashcardStore((state) => state.cards.length);
  const favoriteGenres = useSettingsStore((state) => state.favoriteGenres);
  const [selected, setSelected] = useState<string>(ALL);

  const genreKeys = favoriteGenres.length > 0 ? favoriteGenres : [...DEFAULT_GENRE_KEYS];
  const chipKeys = [ALL, ...genreKeys];
  const shownGenres = selected === ALL ? genreKeys : [selected];

  // Most recently listened first.
  const continueBooks = [...books].sort((a, b) => (progress[b.id]?.updatedAt ?? 0) - (progress[a.id]?.updatedAt ?? 0));

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-background">
      <ScrollView showsVerticalScrollIndicator={false} contentContainerClassName="gap-6 pt-2" contentContainerStyle={{ paddingBottom: bottomSpace }}>
        <VStack className="gap-6 px-4">
          <HStack className="items-start justify-between gap-3">
            <Heading size="2xl" className="flex-1 pt-1 font-heading font-normal" accessibilityRole="header">
              Good <Heading size="2xl" className="font-heading font-normal text-brand">{partOfDay(new Date().getHours())}</Heading>
              {'\n'}What will you listen to today?
            </Heading>
            <Button size="icon" className="h-12 w-12 rounded-full" onPress={() => router.push('/import')} accessibilityLabel="Import from YouTube">
              <ButtonIcon as={Plus} className="h-6 w-6" />
            </Button>
          </HStack>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-4" contentContainerClassName="gap-2 px-4">
            {chipKeys.map((key) => (
              <Button
                key={key}
                variant={key === selected ? 'default' : 'secondary'}
                className="h-11 rounded-full px-5"
                onPress={() => setSelected(key)}>
                <ButtonText>{key === ALL ? 'All' : (genreByKey(key)?.label ?? key)}</ButtonText>
              </Button>
            ))}
          </ScrollView>
        </VStack>

        {/* Shortcut to the flashcard study game, shown once there are cards. */}
        {selected === ALL && cardCount > 0 ? (
          <Pressable
            onPress={() => router.navigate('/study')}
            accessibilityLabel={`Study your ${cardCount} flashcards`}
            className="mx-4 flex-row items-center gap-3 rounded-2xl bg-bar p-4 data-[active=true]:opacity-85">
            <VStack className="flex-1 gap-0.5">
              <Heading size="md" className="font-heading font-normal text-bar-foreground">
                Study your flashcards
              </Heading>
              <Text size="sm" className="text-bar-muted">
                {cardCount} {cardCount === 1 ? 'card' : 'cards'} · swipe to learn
              </Text>
            </VStack>
            <Box className="h-11 w-11 items-center justify-center rounded-full bg-brand">
              <Icon as={Play} size="lg" className="text-brand-foreground" />
            </Box>
          </Pressable>
        ) : null}

        {selected === ALL && continueBooks.length > 0
          ? shelf(
              'Continue listening',
              continueBooks.slice(0, 10).map((book) => (
                <BookCard
                  key={book.id}
                  title={book.title}
                  author={book.author}
                  coverUri={coverService.resolveUri(book)}
                  progress={progressRatio(progress[book.id]?.positionSec ?? 0, progress[book.id]?.durationSec ?? 0)}
                  onPress={() => router.navigate({ pathname: '/book/[id]', params: { id: book.id } })}
                />
              )),
              () => router.push('/library'),
            )
          : null}

        {shownGenres.map((key) => (
          <GenreShelf key={key} genreKey={key} onSeeAll={() => router.push({ pathname: '/search', params: { genre: key } })} />
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
