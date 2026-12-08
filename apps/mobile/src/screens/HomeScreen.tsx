import { useRouter } from 'expo-router';
import type { ParseKeys } from 'i18next';
import Play from 'lucide-react-native/icons/play';
import Plus from 'lucide-react-native/icons/plus';
import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';

import { BookCard } from '@/components/audiobook/BookCard';
import { SuggestionCard } from '@/components/audiobook/SuggestionCard';
import { ExtensionCard } from '@/components/extension/ExtensionCard';
import { Dunkey } from '@/components/mascot/Dunkey';
import { SpeechBubble } from '@/components/mascot/SpeechBubble';
import { LevelChip } from '@/components/rewards/LevelChip';
import { StreakChip } from '@/components/rewards/StreakChip';
import { WeekProgressCard } from '@/components/stats/WeekProgressCard';
import { Box } from '@/components/ui/Box';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { IconButton } from '@/components/ui/IconButton';
import { Screen } from '@/components/ui/Screen';
import { Spinner } from '@/components/ui/Spinner';
import { Tap } from '@/components/ui/Tap';
import { Text } from '@/components/ui/Text';
import { SUGGESTIONS_PER_GENRE, genreByKey, genreLabelKey, shelfGenreKeys } from '@/constants/categories';
import { layout } from '@/constants/layout';
import { useAddVideo } from '@/hooks/useAddVideo';
import { useAudience } from '@/hooks/useAudience';
import { useBottomSpace } from '@/hooks/useBottomSpace';
import { useLearnerName } from '@/hooks/useLearnerName';
import { useNow } from '@/hooks/useNow';
import { useGenreVideos } from '@/hooks/useGenreVideos';
import { useBooks } from '@/hooks/useLibrary';
import { coverService } from '@/services/cover/coverService';
import { useAuthStore } from '@/store/authStore';
import { useFlashcardStore } from '@/store/flashcardStore';
import { useLearningStore } from '@/store/learningStore';
import { useProgressStore } from '@/store/progressStore';
import { useSettingsStore } from '@/store/settingsStore';
import { warmUpSuggestionCovers } from '@/store/suggestionCoverStore';
import { space, typography } from '@/theme/tokens';
import type { Audiobook } from '@/types/audiobook';
import { getDonkeyMood, type HomeDonkeyMood } from '@/utils/donkeyMood';
import { buildDeck } from '@/utils/learning';
import { XP } from '@/utils/rewards';
import { reviewMinutes } from '@/utils/srs';
import { formatDuration, progressRatio } from '@/utils/time';

const styles = StyleSheet.create({
  content: { gap: space[5], paddingTop: space[2] },
  chips: { gap: space[2], paddingHorizontal: space[4] },
  shelf: { gap: space[4], paddingHorizontal: space[4] },
  link: { textDecorationLine: 'underline' },
  texts: { flex: 1, gap: 2 },
  reviewCard: { marginHorizontal: space[4] },
});

const ALL = 'all';
const SHELF_SIZE = 10;

/** Dunkey stands inside a card here, so he is smaller than the mascot dial's full size. */
const CARD_MASCOT_SCALE = 0.75;

type DunkeyLine = 'cardsWaiting' | 'justListen' | Exclude<HomeDonkeyMood, 'neutral'>;

/** What Dunkey says on Home, as text keys: one without a name, one with `{{name}}`. Short. A neutral Dunkey talks about the cards. */
const DUNKEY_LINES = {
  cardsWaiting: { plain: 'home.dunkeyHappy', named: 'home.dunkeyHappyNamed' },
  justListen: { plain: 'home.dunkeyChill', named: 'home.dunkeyChillNamed' },
  sleepy: { plain: 'home.dunkeySleepy', named: 'home.dunkeySleepyNamed' },
  sad: { plain: 'home.dunkeySad', named: 'home.dunkeySadNamed' },
  grumpy: { plain: 'home.dunkeyGrumpy', named: 'home.dunkeyGrumpyNamed' },
} as const satisfies Record<DunkeyLine, { plain: ParseKeys; named: ParseKeys }>;

type ShelfProps = { title: string; children: ReactNode; onSeeAll?: () => void };

/** Section title with "See all", then a horizontal row of book cards. */
const Shelf = ({ title, children, onSeeAll }: ShelfProps) => {
  const { t } = useTranslation();
  const { touch } = useAudience();
  return (
    <Box gap={3}>
      <Box row align="center" justify="between" px={4}>
        <Text variant="headline" accessibilityRole="header">
          {title}
        </Text>
        {!!onSeeAll && (
          <Tap
            onPress={onSeeAll}
            hitSlop={(touch - typography.label.lineHeight) / 2}
            accessibilityRole="link"
            accessibilityLabel={t('home.seeAllShelf', { title })}>
            <Text variant="label" color="accentText" style={styles.link}>
              {t('common.seeAll')}
            </Text>
          </Tap>
        )}
      </Box>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.shelf}>
        {children}
      </ScrollView>
    </Box>
  );
};

/** A row of public-domain audiobooks for one genre. Tapping a book adds it to the library. */
const GenreShelf = ({ genreKey, onSeeAll }: { genreKey: string; onSeeAll: () => void }) => {
  const { t } = useTranslation();
  const { state, retry } = useGenreVideos(genreKey);
  const { addVideo, addingId } = useAddVideo();
  const language = useSettingsStore((state) => state.language);
  const genre = genreByKey(genreKey, language);
  if (!genre) return null;

  const cardHeight = layout.bookCardWidth / layout.coverAspectRatio;

  const renderBooks = (): ReactNode => {
    if (state.status === 'error') {
      return (
        <Box center style={{ height: cardHeight }}>
          <Button label={t('common.tryAgain')} onPress={retry} />
        </Box>
      );
    }
    if (state.status !== 'success') {
      return (
        <Box center style={{ height: cardHeight, width: layout.bookCardWidth }}>
          <Spinner />
        </Box>
      );
    }
    if (state.data.length === 0) {
      return (
        <Box py={5}>
          <Text color="inkMuted">{t('home.nothingFound')}</Text>
        </Box>
      );
    }
    return state.data
      .slice(0, SUGGESTIONS_PER_GENRE)
      .map((video) => <SuggestionCard key={video.videoId} video={video} onPress={() => void addVideo(video)} loading={addingId === video.videoId} />);
  };

  return (
    <Shelf title={t(genreLabelKey(genre.key))} onSeeAll={onSeeAll}>
      {renderBooks()}
    </Shelf>
  );
};

/**
 * The review card: Dunkey, how many flashcards are due and the one yellow play
 * button that starts the session. With nothing due it stays quiet: Dunkey and
 * a short line, no button.
 */
const ReviewCard = () => {
  const { t } = useTranslation();
  const router = useRouter();
  const { isKids, mascotSize } = useAudience();
  const learnerName = useLearnerName();
  const cards = useFlashcardStore((state) => state.cards);
  const progress = useLearningStore((state) => state.progress);
  const lastStudyDay = useLearningStore((state) => state.lastStudyDay);
  const now = useNow();
  // The swipe deck: every card not known yet.
  const dueCards = buildDeck(cards, progress, 'all').length;
  const hasDueCards = dueCards > 0;

  const dunkeyMood = getDonkeyMood(lastStudyDay, now);
  const pickLine = (): DunkeyLine => {
    if (dunkeyMood !== 'neutral') return dunkeyMood;
    return hasDueCards ? 'cardsWaiting' : 'justListen';
  };
  const lineKeys = DUNKEY_LINES[pickLine()];
  const dunkeyLine = learnerName ? t(lineKeys.named, { name: learnerName }) : t(lineKeys.plain);
  const dunkeySize = Math.round(mascotSize * CARD_MASCOT_SCALE);

  if (!hasDueCards) {
    return (
      <Card row align="center" gap={3} style={styles.reviewCard}>
        <Dunkey mood={dunkeyMood} size={dunkeySize} />
        {isKids ? (
          <Box flex>
            <SpeechBubble text={dunkeyLine} />
          </Box>
        ) : (
          <Text color="inkMuted" flex>
            {dunkeyLine}
          </Text>
        )}
      </Card>
    );
  }

  return (
    <Card gap={3} style={styles.reviewCard}>
      {isKids && <SpeechBubble text={dunkeyLine} dunkeyAt="below" />}
      <Box row align="center" gap={3}>
        <Dunkey mood={dunkeyMood} size={dunkeySize} />
        <View style={styles.texts}>
          <Text variant="headline">{t('home.cardsWaiting', { count: dueCards })}</Text>
          <Text variant="label" color="inkMuted">
            {t('home.reviewEstimate', {
              minutes: reviewMinutes(dueCards),
              xp: dueCards * XP.review,
            })}
          </Text>
        </View>
        <IconButton
          icon={Play}
          variant="primary"
          filled
          onPress={() => router.navigate('/study')}
          accessibilityLabel={t('home.startReview', { count: dueCards })}
        />
      </Box>
    </Card>
  );
};

/** Home: streak and level, the greeting, the review card, genre chips, the books in progress and one row per genre. */
export const HomeScreen = () => {
  const { t } = useTranslation();
  const router = useRouter();
  const bottomSpace = useBottomSpace();
  const books = useBooks();
  const progress = useProgressStore((state) => state.progress);
  const favoriteGenres = useSettingsStore((state) => state.favoriteGenres);
  const language = useSettingsStore((state) => state.language);
  const learnerName = useLearnerName();
  const hasOnboarded = useSettingsStore((state) => state.onboarded);
  const isSignedIn = useAuthStore((state) => !!state.user);
  const [selectedGenre, setSelectedGenre] = useState<string>(ALL);

  // Paints the covers of the suggested books in the background. Books that have one are skipped.
  useEffect(() => {
    if (hasOnboarded) void warmUpSuggestionCovers();
  }, [hasOnboarded]);

  // The shelves follow the app language: every book on them is read in it.
  const genreKeys = shelfGenreKeys(favoriteGenres, language);
  const chipKeys = [ALL, ...genreKeys];
  // A chip picked before a change of language may not exist in the new one.
  const shownGenres = selectedGenre === ALL || !genreKeys.includes(selectedGenre) ? genreKeys : [selectedGenre];

  const continueBooks = [...books].sort((a, b) => (progress[b.id]?.updatedAt ?? 0) - (progress[a.id]?.updatedAt ?? 0));

  const timeLeftLabel = (book: Audiobook): string | undefined => {
    const bookProgress = progress[book.id];
    if (bookProgress?.finished) return t('home.finished');
    const leftSec = (bookProgress?.durationSec || book.durationSec) - (bookProgress?.positionSec ?? 0);
    return leftSec > 0 ? t('home.timeLeft', { time: formatDuration(leftSec) }) : undefined;
  };

  return (
    <Screen safeBottom={false}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.content, { paddingBottom: bottomSpace }]}>
        <Box gap={4} px={4}>
          <Box row align="center" gap={2}>
            <StreakChip />
            <LevelChip />
            <Box flex />
            <IconButton icon={Plus} variant="primary" onPress={() => router.push('/import')} accessibilityLabel={t('home.addBook')} />
          </Box>
          <Text variant="title" accessibilityRole="header">
            {learnerName ? t('home.greetingNamed', { name: learnerName }) : t('home.greeting')}
          </Text>
        </Box>

        <ReviewCard />
        {/* The week of the swipe review, read from the account: only when signed in. */}
        {isSignedIn && (
          <View style={styles.reviewCard}>
            <WeekProgressCard />
          </View>
        )}

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {chipKeys.map((key) => (
            <Chip
              key={key}
              label={key === ALL ? t('home.allGenres') : t(genreLabelKey(key))}
              active={key === selectedGenre}
              onPress={() => setSelectedGenre(key)}
            />
          ))}
        </ScrollView>

        {selectedGenre === ALL && continueBooks.length > 0 && (
          <Shelf title={t('home.continueListening')} onSeeAll={() => router.push('/library')}>
            {continueBooks.slice(0, SHELF_SIZE).map((book) => (
              <BookCard
                key={book.id}
                title={book.title}
                author={book.author}
                coverUri={coverService.resolveUri(book)}
                coverFill={coverService.isThumbnail(book) ? 'blur' : 'crop'}
                progress={progressRatio(progress[book.id]?.positionSec ?? 0, progress[book.id]?.durationSec ?? 0)}
                progressLabel={timeLeftLabel(book)}
                onPress={() =>
                  router.navigate({
                    pathname: '/book/[id]',
                    params: { id: book.id },
                  })
                }
              />
            ))}
          </Shelf>
        )}

        {shownGenres.map((key) => (
          <GenreShelf key={key} genreKey={key} onSeeAll={() => router.push({ pathname: '/search', params: { genre: key } })} />
        ))}
        <View style={styles.reviewCard}>
          <ExtensionCard />
        </View>
      </ScrollView>
    </Screen>
  );
};
