import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { Cover } from '@/components/audiobook/Cover';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { RoundIconButton } from '@/components/ui/RoundIconButton';
import { Screen } from '@/components/ui/Screen';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { TextField } from '@/components/ui/TextField';
import { useAddVideo } from '@/hooks/useAddVideo';
import { useAsyncTask } from '@/hooks/useAsyncTask';
import { supportsLocalFiles } from '@/services/audio/audioSourceService';
import { bookIdForVideo, importService } from '@/services/import/importService';
import { useAudioDownloadStore } from '@/store/audioDownloadStore';
import { useLibraryStore } from '@/store/libraryStore';
import { useTranscriptStore } from '@/store/transcriptStore';
import { useTheme } from '@/theme';
import type { VideoMetadata } from '@/types/youtube';
import { parseChapters } from '@/utils/chapterParser';
import { formatDuration } from '@/utils/time';

import { useGoBack } from './book/useGoBack';

/** Drops what an import produced when the user leaves without saving. */
function abandonImport(bookId: string): void {
  if (useLibraryStore.getState().books[bookId]) return;
  useAudioDownloadStore.getState().cancel(bookId);
  useAudioDownloadStore.getState().discardStaged(bookId);
  useTranscriptStore.getState().forget(bookId);
}

/** One quiet line under the button about the audio being fetched. */
function AudioStatus({ bookId }: { bookId: string }) {
  const progress = useAudioDownloadStore((state) => state.active[bookId]);
  const staged = useAudioDownloadStore((state) => !!state.staged[bookId]);
  const error = useAudioDownloadStore((state) => state.errors[bookId]);
  let text: string | null = null;
  if (error) text = error;
  else if (staged) text = 'Audio ready';
  else if (progress) {
    text =
      progress.totalBytes > 0
        ? `Downloading audio, ${Math.round((progress.receivedBytes / progress.totalBytes) * 100)}%`
        : 'Finding the audio';
  }
  if (!text) return null;
  return (
    <AppText variant="caption" color={error ? 'error' : 'textSecondary'} align="center">
      {text}
    </AppText>
  );
}

/**
 * Import from a YouTube link: find the video, show it, add it. The audio
 * download and the text start as soon as the video is found, and are dropped
 * when leaving without adding.
 */
export function ImportScreen() {
  const goBack = useGoBack();
  const params = useLocalSearchParams<{ url?: string }>();
  const { spacing } = useTheme();
  const { state, run, reset } = useAsyncTask<VideoMetadata>();
  const { addVideo, isInLibrary } = useAddVideo();
  const [url, setUrl] = useState(params.url ?? '');
  const [saving, setSaving] = useState(false);

  const video = state.status === 'success' ? state.data : null;
  const chapters = video ? parseChapters(video.description, video.durationSec) : [];
  const alreadyAdded = video ? isInLibrary(video.videoId) : false;
  const pendingBookId = video && !alreadyAdded ? bookIdForVideo(video.videoId) : null;

  useEffect(() => {
    if (!pendingBookId) return;
    return () => abandonImport(pendingBookId);
  }, [pendingBookId]);

  const fetchVideo = async (link: string): Promise<void> => {
    const result = await run((signal) => importService.fetchVideo(link, signal));
    if (!result || isInLibrary(result.videoId)) return;
    const bookId = bookIdForVideo(result.videoId);
    if (supportsLocalFiles) {
      void useAudioDownloadStore.getState().start({ id: bookId, videoId: result.videoId, title: result.title });
    }
    void useTranscriptStore.getState().extract(bookId, result.videoId);
  };

  // A link pasted in Search arrives here already filled in.
  useEffect(() => {
    if (params.url) void fetchVideo(params.url);
    // Runs once for the link the screen was opened with.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const save = async (): Promise<void> => {
    if (!video) return;
    setSaving(true);
    try {
      await addVideo(video, video.description, { replace: true });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen bottomInset>
      <ScreenHeader title="Add a book" left={<RoundIconButton icon="close" label="Close" onPress={goBack} />} />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: spacing.screen, paddingBottom: spacing.xl, gap: spacing.xl }}>
        <TextField
          icon="link"
          value={url}
          onChangeText={(value) => {
            setUrl(value);
            if (state.status !== 'idle') reset();
          }}
          placeholder="Paste a YouTube link"
          accessibilityLabel="YouTube link"
          autoCapitalize="none"
          autoCorrect={false}
          autoFocus={!params.url}
          keyboardType="url"
          returnKeyType="go"
          onSubmitEditing={() => void fetchVideo(url)}
          error={state.status === 'error' ? state.error : null}
        />

        {video ? (
          <View style={{ gap: spacing.xl }}>
            <Cover uri={video.thumbnailUrl} aspectRatio={16 / 9} />
            <View style={{ gap: spacing.xs, alignItems: 'center' }}>
              <AppText variant="title" align="center" numberOfLines={3}>
                {video.title}
              </AppText>
              <AppText variant="body" align="center">
                {video.author}
              </AppText>
              <AppText variant="caption" color="textSecondary" align="center">
                {[
                  video.durationSec > 0 ? formatDuration(video.durationSec) : null,
                  chapters.length > 1 ? `${chapters.length} chapters` : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </AppText>
            </View>
            <View style={{ gap: spacing.sm }}>
              <Button
                label={alreadyAdded ? 'Open book' : 'Add to library'}
                loading={saving}
                onPress={() => void save()}
              />
              {pendingBookId ? <AudioStatus bookId={pendingBookId} /> : null}
            </View>
          </View>
        ) : (
          <Button
            label="Find video"
            loading={state.status === 'loading'}
            disabled={url.trim().length === 0}
            onPress={() => void fetchVideo(url)}
          />
        )}
      </ScrollView>
    </Screen>
  );
}
