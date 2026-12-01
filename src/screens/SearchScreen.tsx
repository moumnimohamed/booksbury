import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';

import { BookCard } from '@/components/audiobook/BookCard';
import { BookListItem } from '@/components/audiobook/BookListItem';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Icon } from '@/components/ui/Icon';
import { OptionChips } from '@/components/ui/OptionChips';
import { Screen } from '@/components/ui/Screen';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { TextField } from '@/components/ui/TextField';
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
import { useTheme } from '@/theme';
import type { Audiobook } from '@/types/audiobook';
import type { VideoMetadata } from '@/types/youtube';
import { bookMeta } from '@/utils/bookFormat';
import { extractVideoId } from '@/utils/youtubeUrl';

const MIN_REMOTE_QUERY = 3;
const DEBOUNCE_MS = 500;
const genreKeys = GENRES.map((genre) => genre.key);

const matchesBook = (book: Audiobook, needle: string): boolean =>
  book.title.toLowerCase().includes(needle) ||
  book.author.toLowerCase().includes(needle) ||
  book.chapters.some((chapter) => chapter.title.toLowerCase().includes(needle));

/** Two columns of book cards. Tapping a card adds the video to the library and opens it. */
function VideoGrid({ videos }: { videos: VideoMetadata[] }) {
  const { spacing } = useTheme();
  const { addVideo, addingId } = useAddVideo();
  const [width, setWidth] = useState(0);
  const cardWidth = width > 0 ? (width - spacing.component) / 2 : 0;
  return (
    <View
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.component, rowGap: spacing.xl }}>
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
    </View>
  );
}

function GenreResults({ genreKey }: { genreKey: string }) {
  const { state, retry } = useGenreVideos(genreKey);
  if (state.status === 'error') {
    return (
      <EmptyState icon="close" tone="error" title="Could not load books" message={state.error}>
        <Button label="Try again" variant="secondary" onPress={retry} />
      </EmptyState>
    );
  }
  if (state.status !== 'success') return <EmptyState loading title="Finding audiobooks" />;
  if (state.data.length === 0) return <EmptyState icon="search" title="Nothing found" />;
  return <VideoGrid videos={state.data} />;
}

/** Search (Figma tab 2): browse genres, or search the library and YouTube. */
export function SearchScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ genre?: string }>();
  const { spacing } = useTheme();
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

  const clear = (
    <Pressable onPress={() => setQuery('')} hitSlop={10} accessibilityRole="button" accessibilityLabel="Clear search">
      <Icon name="close" size={18} color="textSecondary" />
    </Pressable>
  );

  return (
    <Screen>
      <ScreenHeader title="Search" />
      <View style={{ paddingHorizontal: spacing.screen, marginBottom: spacing.lg }}>
        <TextField
          value={query}
          onChangeText={setQuery}
          icon="search"
          trailing={searching ? clear : undefined}
          placeholder="Books, authors or a YouTube link"
          accessibilityLabel="Search"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
        />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: spacing.screen, paddingBottom: bottomSpace, gap: spacing.xl }}>
        {!searching ? (
          <>
            <OptionChips
              options={genreKeys}
              selected={genre}
              onSelect={setGenre}
              format={(key) => genreByKey(key)?.label ?? key}
            />
            <GenreResults genreKey={genre} />
          </>
        ) : null}

        {pastedVideoId ? (
          <Button
            label="Import this video"
            icon="youtube"
            onPress={() => router.push({ pathname: '/import', params: { url: query.trim() } })}
          />
        ) : null}

        {localResults.length > 0 ? (
          <View style={{ gap: spacing.lg }}>
            <AppText variant="heading" accessibilityRole="header">
              In your library
            </AppText>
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
          </View>
        ) : null}

        {searching && !pastedVideoId ? (
          state.status === 'error' ? (
            <EmptyState icon="close" tone="error" title="Search failed" message={state.error} />
          ) : remoteResults.length > 0 ? (
            <View style={{ gap: spacing.lg }}>
              <AppText variant="heading" accessibilityRole="header">
                On YouTube
              </AppText>
              <VideoGrid videos={remoteResults} />
            </View>
          ) : state.status === 'loading' || needle.length < MIN_REMOTE_QUERY || debouncedQuery !== query.trim() ? (
            needle.length >= MIN_REMOTE_QUERY ? <ActivityIndicator /> : null
          ) : localResults.length === 0 ? (
            <EmptyState icon="search" title="No results" message={`Nothing matches "${query.trim()}".`} />
          ) : null
        ) : null}
      </ScrollView>
    </Screen>
  );
}
