import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { BookListItem } from '@/components/audiobook/BookListItem';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { IconButton } from '@/components/ui/IconButton';
import { Screen } from '@/components/ui/Screen';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { TextField } from '@/components/ui/TextField';
import { useAddVideo } from '@/hooks/useAddVideo';
import { useAsyncTask } from '@/hooks/useAsyncTask';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useBooks } from '@/hooks/useLibrary';
import { bookIdForVideo } from '@/services/import/importService';
import { youtubeService } from '@/services/youtube/youtubeService';
import { useProgressStore } from '@/store/progressStore';
import { useSettingsStore } from '@/store/settingsStore';
import { useTheme } from '@/theme';
import type { Audiobook } from '@/types/audiobook';
import type { VideoMetadata } from '@/types/youtube';
import { bookMeta } from '@/utils/bookFormat';
import { formatDuration } from '@/utils/time';
import { extractVideoId } from '@/utils/youtubeUrl';

const MIN_REMOTE_QUERY = 3;
const DEBOUNCE_MS = 500;

const matchesBook = (book: Audiobook, needle: string): boolean =>
  book.title.toLowerCase().includes(needle) ||
  book.author.toLowerCase().includes(needle) ||
  book.chapters.some((chapter) => chapter.title.toLowerCase().includes(needle));

/** Search across the library and, with an API key, across YouTube. */
export function SearchScreen() {
  const router = useRouter();
  const { spacing } = useTheme();
  const books = useBooks();
  const progress = useProgressStore((state) => state.progress);
  const apiKey = useSettingsStore((state) => state.youtubeApiKey);
  const { state, run, reset } = useAsyncTask<VideoMetadata[]>();
  const { addVideo } = useAddVideo();
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebouncedValue(query.trim(), DEBOUNCE_MS);

  const needle = query.trim().toLowerCase();
  const localResults = needle.length > 0 ? books.filter((book) => matchesBook(book, needle)) : [];
  const pastedVideoId = extractVideoId(query);
  const inLibrary = new Set(books.map((book) => book.id));

  useEffect(() => {
    if (!apiKey || debouncedQuery.length < MIN_REMOTE_QUERY || extractVideoId(debouncedQuery)) {
      reset();
      return;
    }
    void run((signal) => youtubeService.search(`${debouncedQuery} audiobook`, apiKey, signal));
  }, [apiKey, debouncedQuery, run, reset]);

  const close = (): void => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  const remoteResults = state.status === 'success' || state.status === 'loading' ? (state.data ?? []) : [];
  const nothingFound =
    needle.length > 0 &&
    localResults.length === 0 &&
    !pastedVideoId &&
    (state.status === 'idle' || (state.status === 'success' && state.data.length === 0));

  return (
    <Screen bottomInset>
      <ScreenHeader centered title="Search" left={<IconButton icon="arrow-left" label="Back" onPress={close} />} />
      <View style={{ paddingHorizontal: spacing.screen, marginBottom: spacing.component }}>
        <TextField
          value={query}
          onChangeText={setQuery}
          placeholder="Title, author, chapter or YouTube link"
          accessibilityLabel="Search"
          autoFocus
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
        />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: spacing.screen, paddingBottom: spacing.xl, gap: spacing.component }}>
        {needle.length === 0 ? (
          <EmptyState
            icon="search"
            title="Find an audiobook"
            message={
              apiKey
                ? 'Search your library and YouTube, or paste a YouTube link.'
                : 'Search your library or paste a YouTube link. Add an API key in Settings to search YouTube too.'
            }
          />
        ) : null}

        {pastedVideoId ? (
          <Button
            label="Import This YouTube Link"
            icon="link"
            variant="accent"
            onPress={() => router.push({ pathname: '/import', params: { url: query.trim() } })}
          />
        ) : null}

        {localResults.length > 0 ? (
          <AppText variant="heading" accessibilityRole="header">
            In your library
          </AppText>
        ) : null}
        {localResults.map((book) => (
          <BookListItem
            key={book.id}
            title={book.title}
            author={book.author}
            thumbnailUrl={book.thumbnailUrl}
            meta={bookMeta(book, progress[book.id])}
            positionSec={progress[book.id]?.positionSec}
            durationSec={progress[book.id]?.durationSec}
            onPress={() => router.push({ pathname: '/book/[id]', params: { id: book.id } })}
          />
        ))}

        {state.status === 'loading' && remoteResults.length === 0 ? (
          <EmptyState loading title="Searching YouTube" />
        ) : null}
        {state.status === 'error' ? (
          <EmptyState icon="close" tone="error" title="YouTube search failed" message={state.error} />
        ) : null}

        {remoteResults.length > 0 ? (
          <AppText variant="heading" accessibilityRole="header">
            On YouTube
          </AppText>
        ) : null}
        {remoteResults.map((video) => (
          <BookListItem
            key={video.videoId}
            title={video.title}
            author={video.author}
            thumbnailUrl={video.thumbnailUrl}
            meta={formatDuration(video.durationSec)}
            onPress={() => void addVideo(video)}
            trailing={
              <Button
                label={inLibrary.has(bookIdForVideo(video.videoId)) ? 'Open' : 'Add'}
                size="compact"
                onPress={() => void addVideo(video)}
              />
            }
          />
        ))}

        {nothingFound ? (
          <EmptyState icon="search" title="No results" message={`Nothing matches "${query.trim()}".`} />
        ) : null}
      </ScrollView>
    </Screen>
  );
}
