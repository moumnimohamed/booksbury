import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { BookGridCard } from '@/components/audiobook/BookGridCard';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { IconButton } from '@/components/ui/IconButton';
import { OptionChips } from '@/components/ui/OptionChips';
import { Screen } from '@/components/ui/Screen';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { EXPLORE_CATEGORIES } from '@/constants/categories';
import { useAddVideo } from '@/hooks/useAddVideo';
import { useAsyncTask } from '@/hooks/useAsyncTask';
import { bookIdForVideo } from '@/services/import/importService';
import { youtubeService } from '@/services/youtube/youtubeService';
import { useLibraryStore } from '@/store/libraryStore';
import { useSettingsStore } from '@/store/settingsStore';
import { useTheme } from '@/theme';
import type { VideoMetadata } from '@/types/youtube';
import { formatDuration } from '@/utils/time';

const categoryKeys = EXPLORE_CATEGORIES.map((category) => category.key);
const labelOf = (key: string): string =>
  EXPLORE_CATEGORIES.find((category) => category.key === key)?.label ?? key;

/** Explore (Figma node 4:516): YouTube audiobooks by category, in a two column grid. */
export function ExploreScreen() {
  const router = useRouter();
  const { dimensions, spacing } = useTheme();
  const apiKey = useSettingsStore((state) => state.youtubeApiKey);
  const books = useLibraryStore((state) => state.books);
  const [categoryKey, setCategoryKey] = useState(categoryKeys[0]);
  const [attempt, setAttempt] = useState(0);
  const { state, run } = useAsyncTask<VideoMetadata[]>();
  const { addVideo } = useAddVideo();

  useEffect(() => {
    const category = EXPLORE_CATEGORIES.find((candidate) => candidate.key === categoryKey);
    if (!apiKey || !category) return;
    void run((signal) => youtubeService.search(category.query, apiKey, signal));
  }, [apiKey, categoryKey, attempt, run]);

  const renderCard = (video: VideoMetadata) => (
    <BookGridCard
      key={video.videoId}
      title={video.title}
      author={video.author}
      thumbnailUrl={video.thumbnailUrl}
      figure={formatDuration(video.durationSec)}
      actionLabel={bookIdForVideo(video.videoId) in books ? 'Open' : 'Add'}
      onPress={() => void addVideo(video)}
      onAction={() => void addVideo(video)}
    />
  );

  const renderBody = () => {
    if (!apiKey) {
      return (
        <EmptyState
          icon="search"
          title="Connect YouTube to explore"
          message="Browsing needs a free YouTube Data API key. You can still import any video with its link.">
          <Button label="Add API Key" variant="accent" onPress={() => router.push('/settings')} />
          <Button label="Import with a Link" variant="outline" icon="link" onPress={() => router.push('/import')} />
        </EmptyState>
      );
    }
    if (state.status === 'error') {
      return (
        <EmptyState icon="close" tone="error" title="Could not load audiobooks" message={state.error}>
          <Button label="Try Again" variant="outline" onPress={() => setAttempt((value) => value + 1)} />
        </EmptyState>
      );
    }
    if (state.status !== 'success') {
      return <EmptyState loading title="Finding audiobooks" />;
    }
    if (state.data.length === 0) {
      return <EmptyState icon="search" title="Nothing found" message="Try another category." />;
    }
    return (
      <View style={{ flexDirection: 'row', gap: spacing.component }}>
        <View style={{ flex: 1, gap: spacing.component }}>
          {state.data.filter((_, index) => index % 2 === 0).map(renderCard)}
        </View>
        <View style={{ flex: 1, gap: spacing.component, marginTop: dimensions.gridCard.stagger }}>
          {state.data.filter((_, index) => index % 2 === 1).map(renderCard)}
        </View>
      </View>
    );
  };

  return (
    <Screen>
      <ScreenHeader
        title="Explore Audiobooks"
        right={
          <>
            <IconButton icon="add" label="Import from YouTube" color="icon" onPress={() => router.push('/import')} />
            <IconButton icon="search" label="Search" onPress={() => router.push('/search')} />
          </>
        }
      />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: spacing.screen, paddingBottom: spacing.xl, gap: spacing.component }}>
        <OptionChips options={categoryKeys} selected={categoryKey} onSelect={setCategoryKey} format={labelOf} />
        {renderBody()}
      </ScrollView>
    </Screen>
  );
}
