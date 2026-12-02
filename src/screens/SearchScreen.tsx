import { useLocalSearchParams, useRouter } from 'expo-router';
import { MonitorPlay, Search, SearchX, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';

import { BookCard } from '@/components/audiobook/BookCard';
import { BookListItem } from '@/components/audiobook/BookListItem';
import { Box } from '@/components/ui/box';
import { Button, ButtonIcon, ButtonText } from '@/components/ui/button';
import { Center } from '@/components/ui/center';
import { Heading } from '@/components/ui/heading';
import { Icon } from '@/components/ui/icon';
import { Input, InputField, InputIcon, InputSlot } from '@/components/ui/input';
import { Pressable } from '@/components/ui/pressable';
import { SafeAreaView } from '@/components/ui/safe-area-view';
import { ScrollView } from '@/components/ui/scroll-view';
import { Spinner } from '@/components/ui/spinner';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { GENRES, genreByKey } from '@/constants/categories';
import { useAddVideo } from '@/hooks/useAddVideo';
import { useAsyncTask } from '@/hooks/useAsyncTask';
import { useBottomSpace } from '@/hooks/useBottomSpace';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useGenreVideos } from '@/hooks/useGenreVideos';
import { useBooks } from '@/hooks/useLibrary';
import { coverService } from '@/services/cover/coverService';
import { youtubeService } from '@/services/youtube/youtubeService';
import { useProgressStore } from '@/store/progressStore';
import type { Audiobook } from '@/types/audiobook';
import type { VideoMetadata } from '@/types/youtube';
import { bookMeta } from '@/utils/bookFormat';
import { extractVideoId } from '@/utils/youtubeUrl';

const MIN_REMOTE_QUERY = 3;
const DEBOUNCE_MS = 500;
const GAP = 16;
const genreKeys = GENRES.map((genre) => genre.key);

const matchesBook = (book: Audiobook, needle: string): boolean =>
  book.title.toLowerCase().includes(needle) ||
  book.author.toLowerCase().includes(needle) ||
  book.chapters.some((chapter) => chapter.title.toLowerCase().includes(needle));

/** A centered icon, title and line, for empty and error states. */
function notice(icon: typeof Search, title: string, body?: string, failed = false) {
  return (
    <Center className="gap-2 py-10">
      <Box className="mb-1 h-16 w-16 items-center justify-center rounded-full bg-muted">
        <Icon as={icon} size="xl" className={failed ? 'text-destructive' : 'text-foreground'} />
      </Box>
      <Heading size="lg" className="font-heading font-normal">
        {title}
      </Heading>
      {body ? <Text className="text-center text-muted-foreground">{body}</Text> : null}
    </Center>
  );
}

/** Two columns of book cards. Tapping a card adds the video to the library and opens it. */
function VideoGrid({ videos }: { videos: VideoMetadata[] }) {
  const { addVideo, addingId } = useAddVideo();
  const [width, setWidth] = useState(0);
  const cardWidth = width > 0 ? (width - GAP) / 2 : 0;
  return (
    <Box onLayout={(event) => setWidth(event.nativeEvent.layout.width)} className="flex-row flex-wrap gap-x-4 gap-y-6">
      {cardWidth > 0
        ? videos.map((video) => (
            <BookCard
              key={video.videoId}
              width={cardWidth}
              title={video.title}
              author={video.author}
              coverUri={video.thumbnailUrl}
              onPress={() => void addVideo(video)}
              loading={addingId === video.videoId}
            />
          ))
        : null}
    </Box>
  );
}

function GenreResults({ genreKey }: { genreKey: string }) {
  const { state, retry } = useGenreVideos(genreKey);
  if (state.status === 'error') {
    return (
      <VStack className="items-center">
        {notice(X, 'Could not load books', state.error, true)}
        <Button variant="secondary" className="rounded-full" onPress={retry}>
          <ButtonText>Try again</ButtonText>
        </Button>
      </VStack>
    );
  }
  if (state.status !== 'success') {
    return (
      <Center className="py-10">
        <Spinner />
      </Center>
    );
  }
  if (state.data.length === 0) return notice(SearchX, 'Nothing found');
  return <VideoGrid videos={state.data} />;
}

/** Search (Figma tab 2): browse genres, or search the library and YouTube. */
export function SearchScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ genre?: string }>();
  const bottomSpace = useBottomSpace();
  const books = useBooks();
  const progress = useProgressStore((state) => state.progress);
  const { state, run, reset } = useAsyncTask<VideoMetadata[]>();
  const [query, setQuery] = useState('');
  const [genre, setGenre] = useState(params.genre && genreByKey(params.genre) ? params.genre : genreKeys[0]);
  const debouncedQuery = useDebouncedValue(query.trim(), DEBOUNCE_MS);

  // "See all" on Home opens this tab with a genre. Adjusted during render, as React recommends.
  const [genreParam, setGenreParam] = useState(params.genre);
  if (params.genre !== genreParam) {
    setGenreParam(params.genre);
    if (params.genre && genreByKey(params.genre)) setGenre(params.genre);
  }

  const needle = query.trim().toLowerCase();
  const searching = needle.length > 0;
  const localResults = searching ? books.filter((book) => matchesBook(book, needle)) : [];
  const pastedVideoId = extractVideoId(query);

  useEffect(() => {
    if (debouncedQuery.length < MIN_REMOTE_QUERY || extractVideoId(debouncedQuery)) {
      reset();
      return;
    }
    void run((signal) => youtubeService.search(`${debouncedQuery} audiobook`, signal));
  }, [debouncedQuery, run, reset]);

  const remoteResults = state.status === 'success' || state.status === 'loading' ? (state.data ?? []) : [];

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-background">
      <Heading size="2xl" className="px-4 pb-4 pt-2 font-heading font-normal">
        Search
      </Heading>
      <Input className="mx-4 mb-4 h-12 rounded-full border-0 bg-secondary px-2">
        <InputSlot className="pl-2">
          <InputIcon as={Search} />
        </InputSlot>
        <InputField
          value={query}
          onChangeText={setQuery}
          placeholder="Books, authors or a YouTube link"
          accessibilityLabel="Search"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
        />
        {searching ? (
          <InputSlot className="pr-2">
            <Pressable onPress={() => setQuery('')} hitSlop={10} accessibilityLabel="Clear search">
              <InputIcon as={X} />
            </Pressable>
          </InputSlot>
        ) : null}
      </Input>

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="gap-6 px-4"
        contentContainerStyle={{ paddingBottom: bottomSpace }}>
        {!searching ? (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-4" contentContainerClassName="gap-2 px-4">
              {genreKeys.map((key) => (
                <Button
                  key={key}
                  variant={key === genre ? 'default' : 'secondary'}
                  className="h-11 rounded-full px-5"
                  onPress={() => setGenre(key)}>
                  <ButtonText>{genreByKey(key)?.label ?? key}</ButtonText>
                </Button>
              ))}
            </ScrollView>
            <GenreResults genreKey={genre} />
          </>
        ) : null}

        {pastedVideoId ? (
          <Button size="lg" className="h-12 rounded-full" onPress={() => router.push({ pathname: '/import', params: { url: query.trim() } })}>
            <ButtonIcon as={MonitorPlay} />
            <ButtonText>Import this video</ButtonText>
          </Button>
        ) : null}

        {localResults.length > 0 ? (
          <VStack className="gap-4">
            <Heading size="lg" className="font-heading font-normal">
              In your library
            </Heading>
            {localResults.map((book) => (
              <BookListItem
                key={book.id}
                title={book.title}
                author={book.author}
                thumbnailUrl={coverService.resolveUri(book)}
                meta={bookMeta(book, progress[book.id])}
                positionSec={progress[book.id]?.positionSec}
                durationSec={progress[book.id]?.durationSec}
                onPress={() => router.navigate({ pathname: '/book/[id]', params: { id: book.id } })}
              />
            ))}
          </VStack>
        ) : null}

        {searching && !pastedVideoId ? (
          state.status === 'error' ? (
            notice(X, 'Search failed', state.error, true)
          ) : remoteResults.length > 0 ? (
            <VStack className="gap-4">
              <Heading size="lg" className="font-heading font-normal">
                On YouTube
              </Heading>
              <VideoGrid videos={remoteResults} />
            </VStack>
          ) : state.status === 'loading' || needle.length < MIN_REMOTE_QUERY || debouncedQuery !== query.trim() ? (
            needle.length >= MIN_REMOTE_QUERY ? (
              <Center className="py-6">
                <Spinner />
              </Center>
            ) : null
          ) : localResults.length === 0 ? (
            notice(SearchX, 'No results', `Nothing matches "${query.trim()}".`)
          ) : null
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
