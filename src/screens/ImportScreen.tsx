import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { Cover } from '@/components/audiobook/Cover';
import { StatBox } from '@/components/audiobook/StatBox';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { Screen } from '@/components/ui/Screen';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { TextField } from '@/components/ui/TextField';
import { useAddVideo } from '@/hooks/useAddVideo';
import { useAsyncTask } from '@/hooks/useAsyncTask';
import { importService } from '@/services/import/importService';
import { useSettingsStore } from '@/store/settingsStore';
import { useTheme } from '@/theme';
import type { VideoMetadata } from '@/types/youtube';
import { parseChapters } from '@/utils/chapterParser';
import { formatClock, formatDuration } from '@/utils/time';

/** How many detected chapters are listed in the preview. */
const PREVIEW_CHAPTERS = 5;

/**
 * YouTube import: validate the link, fetch the metadata, detect chapters,
 * preview, then save to the library. The design file has no import screen, so
 * this one reuses the book screen components.
 */
export function ImportScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ url?: string }>();
  const { dimensions, radius, spacing } = useTheme();
  const apiKey = useSettingsStore((state) => state.youtubeApiKey);
  const { state, run, reset } = useAsyncTask<VideoMetadata>();
  const { addVideo, isInLibrary } = useAddVideo();
  const [url, setUrl] = useState(params.url ?? '');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  const video = state.status === 'success' ? state.data : null;
  const chapters = video ? parseChapters(description, video.durationSec) : [];
  const alreadyAdded = video ? isInLibrary(video.videoId) : false;

  const fetchVideo = async (): Promise<void> => {
    const result = await run((signal) => importService.fetchVideo(url, apiKey, signal));
    if (result) setDescription(result.description);
  };

  const save = async (): Promise<void> => {
    if (!video) return;
    setSaving(true);
    try {
      await addVideo(video, description);
    } finally {
      setSaving(false);
    }
  };

  const close = (): void => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  return (
    <Screen bottomInset>
      <ScreenHeader
        centered
        title="Import"
        left={<IconButton icon="close" label="Close" color="icon" onPress={close} />}
      />
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: spacing.screen, paddingBottom: spacing.xl, gap: spacing.component }}>
        <TextField
          label="YouTube video link"
          value={url}
          onChangeText={(value) => {
            setUrl(value);
            if (state.status !== 'idle') reset();
          }}
          placeholder="https://www.youtube.com/watch?v=..."
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          returnKeyType="go"
          onSubmitEditing={() => void fetchVideo()}
          error={state.status === 'error' ? state.error : null}
        />

        {video ? null : (
          <>
            <Button
              label="Fetch Video"
              icon="link"
              loading={state.status === 'loading'}
              disabled={url.trim().length === 0}
              onPress={() => void fetchVideo()}
            />
            <AppText variant="caption" color="textSecondary">
              {apiKey
                ? 'The title, description, duration and chapters are read from YouTube.'
                : 'Without a YouTube API key only the title and channel are read. You can paste the description to detect chapters, or add a key in Settings.'}
            </AppText>
          </>
        )}

        {video ? (
          <>
            <Cover uri={video.thumbnailUrl} aspectRatio={dimensions.cover.aspectRatio} borderRadius={radius.lg} />
            <View style={{ gap: spacing.xxs }}>
              <AppText variant="title" numberOfLines={3}>
                {video.title}
              </AppText>
              <AppText variant="bodyLarge" color="textSecondary" numberOfLines={1}>
                By {video.author}
              </AppText>
            </View>

            <View style={{ flexDirection: 'row', gap: spacing.md }}>
              <StatBox label="Chapters" value={String(chapters.length)} />
              <StatBox label="Length" value={video.durationSec > 0 ? formatDuration(video.durationSec) : '-'} />
            </View>

            <TextField
              label="Description (timestamps become chapters)"
              value={description}
              onChangeText={setDescription}
              lines={6}
              placeholder={'00:00 Introduction\n05:32 Chapter 1\n18:45 Chapter 2'}
              autoCapitalize="none"
              autoCorrect={false}
            />

            <View style={{ gap: spacing.xs }}>
              {chapters.slice(0, PREVIEW_CHAPTERS).map((chapter) => (
                <AppText key={chapter.id} variant="body" color="textSecondary" numberOfLines={1}>
                  {formatClock(chapter.startSec)}  {chapter.title}
                </AppText>
              ))}
              {chapters.length > PREVIEW_CHAPTERS ? (
                <AppText variant="caption" color="textSecondary">
                  and {chapters.length - PREVIEW_CHAPTERS} more
                </AppText>
              ) : null}
            </View>

            <Button
              label={alreadyAdded ? 'Open in Library' : 'Add to Library'}
              variant="accent"
              icon={alreadyAdded ? 'book' : 'add'}
              loading={saving}
              onPress={() => void save()}
            />
            <AppText variant="caption" color="textSecondary">
              After adding, attach an audio file or a direct audio link to listen. Audio is not taken from YouTube.
            </AppText>
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
