import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';

import { BookCard } from '@/components/audiobook/BookCard';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Icon } from '@/components/ui/Icon';
import { OptionChips } from '@/components/ui/OptionChips';
import { RoundIconButton } from '@/components/ui/RoundIconButton';
import { Screen } from '@/components/ui/Screen';
import { DEFAULT_GENRE_KEYS, genreByKey } from '@/constants/categories';
import { useAddVideo } from '@/hooks/useAddVideo';
import { useBottomSpace } from '@/hooks/useBottomSpace';
import { useGenreVideos } from '@/hooks/useGenreVideos';
import { useBooks } from '@/hooks/useLibrary';
import { coverService } from '@/services/cover/coverService';
import { useFlashcardStore } from '@/store/flashcardStore';
import { useProgressStore } from '@/store/progressStore';
import { useSettingsStore } from '@/store/settingsStore';
import { useTheme } from '@/theme';
import type { VideoMetadata } from '@/types/youtube';
import { progressRatio } from '@/utils/time';

const ALL = 'all';

function partOfDay(hour: number): string {
  if (hour < 12) return 'morning';
  if (hour < 18) return 'afternoon';
  return 'evening';
}

type ShelfProps = {
  title: string;
  onSeeAll?: () => void;
  children: ReactNode;
};

/** Section title with "See all", then a horizontal row of book cards. */
function Shelf({ title, onSeeAll, children }: ShelfProps) {
  const { spacing } = useTheme();
  return (
    <View style={{ gap: spacing.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.screen }}>
        <AppText variant="heading" accessibilityRole="header">
          {title}
        </AppText>
        {onSeeAll ? (
          <Pressable onPress={onSeeAll} hitSlop={10} accessibilityRole="link" accessibilityLabel={`See all ${title}`}>
            <AppText variant="body" color="accent">
              See all
            </AppText>
          </Pressable>
        ) : null}
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: spacing.lg + 2, paddingHorizontal: spacing.screen, paddingBottom: spacing.md }}>
        {children}
      </ScrollView>
    </View>
  );
}

/** A row of YouTube audiobooks for one genre. Tapping a book adds it to the library. */
function GenreShelf({ genreKey, onSeeAll }: { genreKey: string; onSeeAll: () => void }) {
  const { dimensions, spacing } = useTheme();
  const { state, retry } = useGenreVideos(genreKey);
  const { addVideo, addingId } = useAddVideo();
  const genre = genreByKey(genreKey);
  if (!genre) return null;

  const cardHeight = dimensions.bookCard.width / dimensions.bookCard.coverAspectRatio;
  let content: ReactNode;
  if (state.status === 'error') {
    content = (
      <View style={{ height: cardHeight, justifyContent: 'center' }}>
        <Button label="Try again" variant="secondary" size="compact" onPress={retry} />
      </View>
    );
  } else if (state.status !== 'success') {
    content = (
      <View style={{ height: cardHeight, width: dimensions.bookCard.width, justifyContent: 'center' }}>
        <ActivityIndicator />
      </View>
    );
  } else {
    content = state.data.slice(0, 10).map((video: VideoMetadata) => (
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

  return (
    <Shelf title={genre.label} onSeeAll={onSeeAll}>
      {content}
      {state.status === 'success' && state.data.length === 0 ? (
        <AppText variant="body" color="textSecondary" style={{ paddingVertical: spacing.xl }}>
          Nothing found.
        </AppText>
      ) : null}
    </Shelf>
  );
}

/** Shortcut to the flashcard study game, shown once there are cards. */
function StudyBanner({ count, onPress }: { count: number; onPress: () => void }) {
  const { colors, radius, spacing } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Study your ${count} flashcards`}
      style={({ pressed }) => ({
        marginHorizontal: spacing.screen,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        padding: spacing.card,
        borderRadius: radius.lg,
        backgroundColor: colors.bar,
        opacity: pressed ? 0.85 : 1,
      })}>
      <View style={{ flex: 1, gap: spacing.xxs }}>
        <AppText variant="heading" color="textOnBar">
          Study your flashcards
        </AppText>
        <AppText variant="caption" color="iconOnBarMuted">
          {count} {count === 1 ? 'card' : 'cards'} · swipe to learn
        </AppText>
      </View>
      <View style={{ width: 44, height: 44, borderRadius: radius.pill, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="play" size={20} color="textOnAccent" />
      </View>
    </Pressable>
  );
}

/** Home (Figma "Main" frame): greeting, genre chips, the books in progress and one row per genre. */
export function HomeScreen() {
  const router = useRouter();
  const { spacing } = useTheme();
  const bottomSpace = useBottomSpace();
  const books = useBooks();
  const progress = useProgressStore((state) => state.progress);
  const cardCount = useFlashcardStore((state) => state.cards.length);
  const favoriteGenres = useSettingsStore((state) => state.favoriteGenres);
  const [selected, setSelected] = useState<string>(ALL);

  const genreKeys = favoriteGenres.length > 0 ? favoriteGenres : [...DEFAULT_GENRE_KEYS];
  const chipKeys = [ALL, ...genreKeys];
  const shownGenres = selected === ALL ? genreKeys : [selected];

  // Books started and not finished first, most recent first, then the rest of the library.
  const continueBooks = [...books].sort(
    (a, b) => (progress[b.id]?.updatedAt ?? 0) - (progress[a.id]?.updatedAt ?? 0),
  );

  const seeAll = (genreKey: string): void => router.push({ pathname: '/search', params: { genre: genreKey } });

  return (
    <Screen>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: bottomSpace, gap: spacing.xl }}>
        <View style={{ paddingHorizontal: spacing.screen, gap: spacing.xl }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: spacing.md }}>
            <AppText variant="display" accessibilityRole="header" style={{ flex: 1, paddingTop: spacing.xs }}>
              Good{' '}
              <AppText variant="display" color="accent">
                {partOfDay(new Date().getHours())}
              </AppText>
              {'\n'}What will you listen to today?
            </AppText>
            <RoundIconButton icon="add" label="Import from YouTube" onPress={() => router.push('/import')} />
          </View>
          <OptionChips
            options={chipKeys}
            selected={selected}
            onSelect={setSelected}
            format={(key) => (key === ALL ? 'All' : (genreByKey(key)?.label ?? key))}
          />
        </View>

        {selected === ALL && cardCount > 0 ? <StudyBanner count={cardCount} onPress={() => router.navigate('/study')} /> : null}

        {selected === ALL && continueBooks.length > 0 ? (
          <Shelf title="Continue listening" onSeeAll={() => router.push('/library')}>
            {continueBooks.slice(0, 10).map((book) => (
              <BookCard
                key={book.id}
                title={book.title}
                author={book.author}
                coverUri={coverService.resolveUri(book)}
                progress={progressRatio(progress[book.id]?.positionSec ?? 0, progress[book.id]?.durationSec ?? 0)}
                onPress={() => router.navigate({ pathname: '/book/[id]', params: { id: book.id } })}
              />
            ))}
          </Shelf>
        ) : null}

        {shownGenres.map((key) => (
          <GenreShelf key={key} genreKey={key} onSeeAll={() => seeAll(key)} />
        ))}

        {shownGenres.length === 0 && books.length === 0 ? (
          <EmptyState icon="book" title="Your shelf is empty" message="Paste a YouTube audiobook link to start." />
        ) : null}
      </ScrollView>
    </Screen>
  );
}
