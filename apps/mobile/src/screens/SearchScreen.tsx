import { useLocalSearchParams, useRouter } from 'expo-router';
import type { LucideIcon } from 'lucide-react-native';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import MonitorPlay from 'lucide-react-native/icons/monitor-play';
import Search from 'lucide-react-native/icons/search';
import SearchX from 'lucide-react-native/icons/search-x';
import X from 'lucide-react-native/icons/x';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';

import { BookListItem } from '@/components/audiobook/BookListItem';
import { SuggestionCard } from '@/components/audiobook/SuggestionCard';
import { Box } from '@/components/ui/Box';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Icon } from '@/components/ui/Icon';
import { IconButton } from '@/components/ui/IconButton';
import { Screen } from '@/components/ui/Screen';
import { Spinner } from '@/components/ui/Spinner';
import { Tap } from '@/components/ui/Tap';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { genreLabelKey, genresFor } from '@/constants/categories';
import { useAddVideo } from '@/hooks/useAddVideo';
import { useAsyncTask } from '@/hooks/useAsyncTask';
import { useBottomSpace } from '@/hooks/useBottomSpace';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useGenreVideos } from '@/hooks/useGenreVideos';
import { useBooks } from '@/hooks/useLibrary';
import { coverService } from '@/services/cover/coverService';
import { youtubeService } from '@/services/youtube/youtubeService';
import { useProgressStore } from '@/store/progressStore';
import { useSettingsStore } from '@/store/settingsStore';
import { space } from '@/theme/tokens';
import type { VideoMetadata } from '@/types/youtube';
import { bookMeta, matchesBook } from '@/utils/bookFormat';
import { extractVideoId } from '@/utils/youtubeUrl';

const GRID_GAP = space[4];

const styles = StyleSheet.create({
  content: { gap: space[5], paddingHorizontal: space[4], paddingTop: space[1] },
  // The chips scroll to the edges of the screen, past the side margin of the content.
  chipScroll: { marginHorizontal: -space[4] },
  chips: { gap: space[2], paddingHorizontal: space[4] },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: GRID_GAP, rowGap: space[5] },
  noticeIcon: { width: 64, height: 64, marginBottom: space[1] },
  rowIcon: { width: 44, height: 44 },
  texts: { flex: 1, gap: 2 },
});

const MIN_REMOTE_QUERY = 3;
const DEBOUNCE_MS = 500;
const CLEAR_BUTTON_SIZE = 32;

type SearchNoticeProps = { icon: LucideIcon; title: string; body?: string | null; isFailed?: boolean };

/** A centered icon, title and line, for empty and error states. */
const SearchNotice = ({ icon, title, body, isFailed = false }: SearchNoticeProps) => {
  return (
    <Box center gap={2} py={6}>
      <Box center bg="surface100" radius="pill" style={styles.noticeIcon}>
        <Icon as={icon} size={28} color={isFailed ? 'danger' : 'ink'} />
      </Box>
      <Text variant="headline" align="center">
        {title}
      </Text>
      {!!body && (
        <Text color="inkMuted" align="center">
          {body}
        </Text>
      )}
    </Box>
  );
};

/** Two columns of suggested books. Tapping a card adds the video to the library and opens it. */
const VideoGrid = ({ videos }: { videos: VideoMetadata[] }) => {
  const { addVideo, addingId } = useAddVideo();
  const [gridWidth, setGridWidth] = useState(0);
  const cardWidth = gridWidth > 0 ? Math.floor((gridWidth - GRID_GAP) / 2) : 0;
  return (
    <View onLayout={(event) => setGridWidth(event.nativeEvent.layout.width)} style={styles.grid}>
      {cardWidth > 0 &&
        videos.map((video) => (
          <SuggestionCard key={video.videoId} video={video} width={cardWidth} onPress={() => void addVideo(video)} loading={addingId === video.videoId} />
        ))}
    </View>
  );
};

const GenreResults = ({ genreKey }: { genreKey: string }) => {
  const { t } = useTranslation();
  const { state, retry } = useGenreVideos(genreKey);
  if (state.status === 'error') {
    return (
      <Box align="center">
        <SearchNotice icon={X} title={t('search.genreFailedTitle')} body={state.error} isFailed />
        <Button label={t('common.tryAgain')} onPress={retry} />
      </Box>
    );
  }
  if (state.status !== 'success') {
    return (
      <Box center py={6}>
        <Spinner />
      </Box>
    );
  }
  if (state.data.length === 0) return <SearchNotice icon={SearchX} title={t('search.genreEmptyTitle')} />;
  return <VideoGrid videos={state.data} />;
};

/**
 * Search: browse genres, search the library and the public-domain audiobook
 * channels, or paste a YouTube link to import any video.
 */
export const SearchScreen = () => {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ genre?: string }>();
  const bottomSpace = useBottomSpace();
  const books = useBooks();
  const progress = useProgressStore((state) => state.progress);
  const { state, run, reset } = useAsyncTask<VideoMetadata[]>();
  const [searchQuery, setSearchQuery] = useState('');
  const language = useSettingsStore((state) => state.language);
  const genreKeys = genresFor(language).map((genre) => genre.key);
  const [pickedGenre, setPickedGenre] = useState(params.genre);
  // A genre picked before a change of language, or one this language does not have, falls back to the first shelf.
  const selectedGenre = pickedGenre && genreKeys.includes(pickedGenre) ? pickedGenre : genreKeys[0];
  const debouncedQuery = useDebouncedValue(searchQuery.trim(), DEBOUNCE_MS);

  // "See all" on Home opens this tab with a genre. Adjusted during render, as React recommends.
  const [genreParam, setGenreParam] = useState(params.genre);
  if (params.genre !== genreParam) {
    setGenreParam(params.genre);
    if (params.genre) setPickedGenre(params.genre);
  }

  const needle = searchQuery.trim().toLowerCase();
  const isSearching = needle.length > 0;
  const localResults = isSearching ? books.filter((book) => matchesBook(book, needle)) : [];
  const pastedVideoId = extractVideoId(searchQuery);

  useEffect(() => {
    if (debouncedQuery.length < MIN_REMOTE_QUERY || extractVideoId(debouncedQuery)) {
      reset();
      return;
    }
    void run((signal) => youtubeService.searchBooks(debouncedQuery, language, signal));
  }, [debouncedQuery, language, run, reset]);

  const remoteResults = state.status === 'success' || state.status === 'loading' ? (state.data ?? []) : [];

  /** YouTube results under the library matches, or why there are none yet. */
  const renderRemoteResults = () => {
    if (state.status === 'error') return <SearchNotice icon={X} title={t('search.failedTitle')} body={state.error} isFailed />;
    if (remoteResults.length > 0) {
      return (
        <Box gap={4}>
          <Text variant="headline" accessibilityRole="header">
            {t('search.freeAudiobooks')}
          </Text>
          <VideoGrid videos={remoteResults} />
        </Box>
      );
    }
    const isWaiting = state.status === 'loading' || needle.length < MIN_REMOTE_QUERY || debouncedQuery !== searchQuery.trim();
    if (isWaiting) {
      if (needle.length < MIN_REMOTE_QUERY) return null;
      return (
        <Box center py={5}>
          <Spinner />
        </Box>
      );
    }
    if (localResults.length === 0) {
      return <SearchNotice icon={SearchX} title={t('search.noResultsTitle')} body={t('search.noResultsBody', { query: searchQuery.trim() })} />;
    }
    return null;
  };

  return (
    <Screen safeBottom={false}>
      <Box gap={4} px={4} pt={2} pb={3}>
        <Text variant="title" accessibilityRole="header">
          {t('search.title')}
        </Text>
        <TextField
          pill
          icon={Search}
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder={t('search.placeholder')}
          accessibilityLabel={t('search.title')}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          trailing={
            isSearching ? (
              <IconButton icon={X} variant="plain" size={CLEAR_BUTTON_SIZE} onPress={() => setSearchQuery('')} accessibilityLabel={t('search.clear')} />
            ) : undefined
          }
        />
      </Box>

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, { paddingBottom: bottomSpace }]}>
        {!isSearching && (
          <>
            <Tap
              onPress={() => router.push('/import')}
              accessibilityLabel={t('search.pasteLinkTitle')}
              accessibilityHint={t('search.pasteLinkHint')}
              row
              align="center"
              gap={3}
              p={3}
              bg="surface0"
              radius="md"
              border
              shadow="card"
              pressedBg="surface100">
              <Box center bg="surface100" radius="pill" style={styles.rowIcon}>
                <Icon as={MonitorPlay} size={22} />
              </Box>
              <View style={styles.texts}>
                <Text variant="label">{t('search.pasteLinkTitle')}</Text>
                <Text variant="caption" color="inkMuted">
                  {t('search.pasteLinkHint')}
                </Text>
              </View>
              <Icon as={ChevronRight} size={20} color="inkSubtle" />
            </Tap>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll} contentContainerStyle={styles.chips}>
              {genreKeys.map((key) => (
                <Chip key={key} label={t(genreLabelKey(key))} active={key === selectedGenre} onPress={() => setPickedGenre(key)} />
              ))}
            </ScrollView>
            <GenreResults genreKey={selectedGenre} />
          </>
        )}

        {!!pastedVideoId && (
          <Button
            variant="primary"
            icon={MonitorPlay}
            label={t('search.importVideo')}
            full
            onPress={() => router.push({ pathname: '/import', params: { url: searchQuery.trim() } })}
          />
        )}

        {localResults.length > 0 && (
          <Box gap={3}>
            <Text variant="headline" accessibilityRole="header">
              {t('search.inLibrary')}
            </Text>
            {localResults.map((book) => (
              <BookListItem
                key={book.id}
                title={book.title}
                author={book.author}
                coverUri={coverService.resolveUri(book)}
                coverFill={coverService.isThumbnail(book) ? 'blur' : 'crop'}
                meta={bookMeta(book, t, progress[book.id])}
                positionSec={progress[book.id]?.positionSec}
                durationSec={progress[book.id]?.durationSec}
                onPress={() => router.navigate({ pathname: '/book/[id]', params: { id: book.id } })}
              />
            ))}
          </Box>
        )}

        {isSearching && !pastedVideoId && renderRemoteResults()}
      </ScrollView>
    </Screen>
  );
};
