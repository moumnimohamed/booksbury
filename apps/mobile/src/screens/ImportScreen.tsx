import { useLocalSearchParams, useRouter } from 'expo-router';
import FileText from 'lucide-react-native/icons/file-text';
import Info from 'lucide-react-native/icons/info';
import Link from 'lucide-react-native/icons/link';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet } from 'react-native';

import { Cover } from '@/components/audiobook/Cover';
import { OptionRows } from '@/components/audiobook/OptionRows';
import { Box } from '@/components/ui/Box';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Screen } from '@/components/ui/Screen';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { isOpenChannel } from '@/constants/openChannels';
import { useAddVideo } from '@/hooks/useAddVideo';
import { useAsyncTask } from '@/hooks/useAsyncTask';
import { supportsLocalFiles } from '@/services/audio/audioSourceService';
import { abandonImport } from '@/services/import/abandonImport';
import { bookIdForVideo, importService } from '@/services/import/importService';
import { useAudioDownloadStore } from '@/store/audioDownloadStore';
import { useTranscriptStore } from '@/store/transcriptStore';
import { space } from '@/theme/tokens';
import type { VideoMetadata } from '@/types/youtube';
import { parseChapters } from '@/utils/chapterParser';
import { formatDuration } from '@/utils/time';

const styles = StyleSheet.create({
  content: { gap: space[5], paddingHorizontal: space[4], paddingBottom: space[5] },
});

/** One quiet line under the button about the audio being fetched. */
const AudioStatus = ({ bookId }: { bookId: string }) => {
  const { t } = useTranslation();
  const downloadProgress = useAudioDownloadStore((state) => state.activeDownloads[bookId]);
  const isAudioStaged = useAudioDownloadStore((state) => !!state.stagedAudio[bookId]);
  const downloadError = useAudioDownloadStore((state) => state.downloadErrors[bookId]);

  const statusText = (): string | null => {
    if (downloadError) return downloadError;
    if (isAudioStaged) return t('importBook.audioReady');
    if (!downloadProgress) return null;
    if (downloadProgress.totalBytes <= 0) return t('book.findingAudio');
    return t('importBook.downloadingAudio', { percent: Math.round((downloadProgress.receivedBytes / downloadProgress.totalBytes) * 100) });
  };

  const text = statusText();
  if (!text) return null;
  return (
    <Text variant="caption" color={downloadError ? 'danger' : 'inkMuted'} align="center">
      {text}
    </Text>
  );
};

/**
 * Import from a YouTube link: find the video, show it, add it. The audio
 * download and the text start as soon as the video is found, and are dropped
 * when leaving without adding.
 */
export const ImportScreen = () => {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ url?: string }>();
  const { state, run, reset } = useAsyncTask<VideoMetadata>();
  const { addVideo, isInLibrary } = useAddVideo();
  const [videoUrl, setVideoUrl] = useState(params.url ?? '');
  const [isSaving, setIsSaving] = useState(false);

  const video = state.status === 'success' ? state.data : null;
  const chapters = video ? parseChapters(video.description, video.durationSec) : [];
  const isAlreadyAdded = video ? isInLibrary(video.videoId) : false;
  const pendingBookId = video && !isAlreadyAdded ? bookIdForVideo(video.videoId) : null;

  useEffect(() => {
    if (!pendingBookId) return;
    return () => abandonImport(pendingBookId);
  }, [pendingBookId]);

  const handleFetchVideo = async (link: string): Promise<void> => {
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
    if (params.url) void handleFetchVideo(params.url);
    // Runs once for the link the screen was opened with.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleChangeUrl = (value: string): void => {
    setVideoUrl(value);
    if (state.status !== 'idle') reset();
  };

  const handleSave = async (): Promise<void> => {
    if (!video) return;
    setIsSaving(true);
    try {
      await addVideo(video, video.description, { replace: true });
    } finally {
      setIsSaving(false);
    }
  };

  const detailParts: string[] = [];
  if (video && video.durationSec > 0) detailParts.push(formatDuration(video.durationSec));
  if (chapters.length > 1) detailParts.push(t('book.chapters', { count: chapters.length }));
  const videoDetails = detailParts.join(' · ');
  const saveLabel = isAlreadyAdded ? t('importBook.openBook') : t('importBook.addToLibrary');

  return (
    <Screen header={<ScreenHeader leading="close" title={t('importBook.title')} />}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        <TextField
          pill
          icon={Link}
          value={videoUrl}
          onChangeText={handleChangeUrl}
          placeholder={t('importBook.linkPlaceholder')}
          accessibilityLabel={t('importBook.linkLabel')}
          errorText={state.status === 'error' ? state.error : null}
          autoCapitalize="none"
          autoCorrect={false}
          autoFocus={!params.url}
          keyboardType="url"
          returnKeyType="go"
          onSubmitEditing={() => void handleFetchVideo(videoUrl)}
        />

        {video ? (
          <Box gap={5}>
            <Cover uri={video.thumbnailUrl} aspectRatio={16 / 9} />
            <Box align="center" gap={1}>
              <Text variant="title" align="center" numberOfLines={3}>
                {video.title}
              </Text>
              {!!video.author && (
                <Text color="inkMuted" align="center">
                  {video.author}
                </Text>
              )}
              {!!videoDetails && (
                <Text variant="caption" color="inkSubtle" align="center">
                  {videoDetails}
                </Text>
              )}
            </Box>
            {!isOpenChannel(video.channelId) && (
              <Box row align="center" gap={3} p={3} bg="surface100" radius="md">
                <Icon as={Info} size={20} color="inkMuted" />
                <Text variant="caption" color="inkMuted" flex>
                  {t('importBook.notOpenChannel')}
                </Text>
              </Box>
            )}
            <Box gap={2}>
              <Button variant="primary" full label={saveLabel} loading={isSaving} onPress={() => void handleSave()} />
              {!!pendingBookId && <AudioStatus bookId={pendingBookId} />}
            </Box>
          </Box>
        ) : (
          // Ink, so the one yellow button of this screen stays "Add to library".
          <Button
            variant="ink"
            full
            label={t('importBook.findVideo')}
            loading={state.status === 'loading'}
            disabled={videoUrl.trim().length === 0}
            onPress={() => void handleFetchVideo(videoUrl)}
          />
        )}

        {!video && (
          <Box gap={2}>
            {/* Replaces this modal, so adding the text leads straight to its reader instead of back here. */}
            <OptionRows items={[{ icon: FileText, title: t('readAloud.addTextEntry'), hasChevron: true, onPress: () => router.replace('/import-text') }]} />
            <Text variant="caption" color="inkSubtle">
              {t('readAloud.addTextHint')}
            </Text>
          </Box>
        )}
      </ScrollView>
    </Screen>
  );
};
