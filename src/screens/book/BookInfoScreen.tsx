import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Cover } from '@/components/audiobook/Cover';
import { SegmentTabs } from '@/components/audiobook/SegmentTabs';
import { StatBox } from '@/components/audiobook/StatBox';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { IconButton } from '@/components/ui/IconButton';
import { Screen } from '@/components/ui/Screen';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { useBook, useBookProgress } from '@/hooks/useLibrary';
import { usePlayBook } from '@/hooks/usePlayBook';
import { playerService } from '@/services/audio/playerService';
import { useLibraryStore } from '@/store/libraryStore';
import { usePlayerStore } from '@/store/playerStore';
import { useTheme } from '@/theme';
import type { Chapter } from '@/types/audiobook';
import { progressPercent, publishedYear } from '@/utils/bookFormat';
import { formatDuration } from '@/utils/time';

import { BookAudioTab } from './BookAudioTab';
import { BookChaptersTab } from './BookChaptersTab';
import { BookDetailsTab } from './BookDetailsTab';

const TABS = [
  { key: 'synopsis', label: 'Synopsis' },
  { key: 'chapters', label: 'Chapters' },
  { key: 'details', label: 'Details' },
  { key: 'audio', label: 'Audio' },
] as const;
type TabKey = (typeof TABS)[number]['key'];

const isTabKey = (value: unknown): value is TabKey => TABS.some((tab) => tab.key === value);

/** Book info (Figma node 4:518). */
export function BookInfoScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, dimensions, radius, spacing } = useTheme();
  const params = useLocalSearchParams<{ id: string; tab?: string }>();
  const book = useBook(params.id);
  const progress = useBookProgress(params.id);
  const toggleSaved = useLibraryStore((state) => state.toggleSaved);
  const isCurrent = usePlayerStore((state) => state.bookId === params.id);
  const isPlaying = usePlayerStore((state) => state.isPlaying);
  const playBook = usePlayBook();
  const [tab, setTab] = useState<TabKey>(isTabKey(params.tab) ? params.tab : 'synopsis');

  const goBack = (): void => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  if (!book) {
    return (
      <Screen bottomInset>
        <ScreenHeader
          centered
          title="Book Info"
          left={<IconButton icon="arrow-left" label="Back" onPress={goBack} />}
        />
        <View style={{ paddingHorizontal: spacing.screen }}>
          <EmptyState icon="book" title="Book not found" message="It may have been deleted from your library." />
        </View>
      </Screen>
    );
  }

  const percent = progressPercent(progress);
  const figure = percent > 0 ? `${percent}%` : book.durationSec > 0 ? formatDuration(book.durationSec) : '';
  const playLabel = !book.audioSource
    ? 'Add Audio'
    : isCurrent && isPlaying
      ? 'Pause'
      : percent > 0 && percent < 100
        ? 'Resume'
        : 'Play Audio';

  const onPlayPress = (): void => {
    if (!book.audioSource) {
      setTab('audio');
    } else if (isCurrent && isPlaying) {
      playerService.pause();
    } else {
      playBook(book);
    }
  };

  const onPlayChapter = (chapter: Chapter): void => {
    if (!book.audioSource) {
      setTab('audio');
    } else {
      playBook(book, chapter.startSec);
    }
  };

  const barHeight = dimensions.button.height + spacing.lg + insets.bottom;

  return (
    <Screen>
      <ScreenHeader
        centered
        title="Book Info"
        left={<IconButton icon="arrow-left" label="Back" onPress={goBack} />}
        right={
          <IconButton
            icon="save"
            label={book.saved ? 'Remove from saved' : 'Save'}
            color={book.saved ? 'accent' : undefined}
            onPress={() => void toggleSaved(book.id)}
          />
        }
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingHorizontal: spacing.screen,
          paddingBottom: barHeight + spacing.xxl,
        }}>
        <Cover uri={book.thumbnailUrl} aspectRatio={dimensions.cover.aspectRatio} borderRadius={radius.lg} />

        <View
          style={{
            marginTop: spacing.component + spacing.chipGap,
            flexDirection: 'row',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            gap: spacing.md,
          }}>
          <View style={{ flex: 1, gap: spacing.xxs }}>
            <AppText variant="title" numberOfLines={2}>
              {book.title}
            </AppText>
            <AppText variant="bodyLarge" color="textSecondary" numberOfLines={1}>
              By {book.author}
            </AppText>
          </View>
          {figure ? <AppText variant="display">{figure}</AppText> : null}
        </View>

        <View style={{ marginTop: spacing.component, flexDirection: 'row', gap: spacing.md }}>
          <StatBox label="Released" value={publishedYear(book.publishedAt)} />
          <StatBox label="Chapters" value={String(book.chapters.length)} />
          <StatBox label="Length" value={book.durationSec > 0 ? formatDuration(book.durationSec) : '-'} />
        </View>

        <View style={{ marginTop: spacing.section + spacing.xxs, marginBottom: spacing.component }}>
          <SegmentTabs tabs={TABS} selected={tab} onSelect={setTab} />
        </View>

        {tab === 'synopsis' ? (
          <AppText variant="paragraph" color="textSecondary">
            {book.description.trim().length > 0
              ? book.description
              : 'No description yet. Open the Chapters tab to paste one and detect chapters.'}
          </AppText>
        ) : null}
        {tab === 'chapters' ? <BookChaptersTab book={book} onPlayChapter={onPlayChapter} /> : null}
        {tab === 'details' ? <BookDetailsTab book={book} progress={progress} /> : null}
        {tab === 'audio' ? <BookAudioTab book={book} onDeleted={goBack} /> : null}
      </ScrollView>

      {/* Fade and actions pinned to the bottom, as in the design. */}
      <View
        pointerEvents="box-none"
        style={{
          position: 'absolute',
          right: 0,
          bottom: 0,
          left: 0,
          height: Math.max(dimensions.bottomFade, barHeight + spacing.xl),
          justifyContent: 'flex-end',
          paddingHorizontal: spacing.screen,
          paddingBottom: insets.bottom + spacing.lg,
          backgroundImage: `linear-gradient(to bottom, ${colors.backgroundTransparent} 0%, ${colors.background} 27.4%)`,
        }}>
        <View style={{ flexDirection: 'row', gap: spacing.component }}>
          <Button label="Chapters" icon="book" variant="accent" fill onPress={() => setTab('chapters')} />
          <Button label={playLabel} icon="play-circle" variant="primary" fill onPress={onPlayPress} />
        </View>
      </View>
    </Screen>
  );
}
