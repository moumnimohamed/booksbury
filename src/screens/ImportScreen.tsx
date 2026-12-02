import { useLocalSearchParams } from 'expo-router';
import { Link, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';

import { Cover } from '@/components/audiobook/Cover';
import { Box } from '@/components/ui/box';
import { Button, ButtonIcon, ButtonSpinner, ButtonText } from '@/components/ui/button';
import { Heading } from '@/components/ui/heading';
import { HStack } from '@/components/ui/hstack';
import { Input, InputField, InputIcon, InputSlot } from '@/components/ui/input';
import { SafeAreaView } from '@/components/ui/safe-area-view';
import { ScrollView } from '@/components/ui/scroll-view';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { useAddVideo } from '@/hooks/useAddVideo';
import { useAsyncTask } from '@/hooks/useAsyncTask';
import { supportsLocalFiles } from '@/services/audio/audioSourceService';
import { bookIdForVideo, importService } from '@/services/import/importService';
import { useAudioDownloadStore } from '@/store/audioDownloadStore';
import { useLibraryStore } from '@/store/libraryStore';
import { useTranscriptStore } from '@/store/transcriptStore';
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
    text = progress.totalBytes > 0 ? `Downloading audio, ${Math.round((progress.receivedBytes / progress.totalBytes) * 100)}%` : 'Finding the audio';
  }
  if (!text) return null;
  return (
    <Text size="sm" className={`text-center ${error ? 'text-destructive' : 'text-muted-foreground'}`}>
      {text}
    </Text>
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
    <SafeAreaView className="flex-1 bg-background">
      <HStack className="items-center gap-3 px-4 pb-4 pt-2">
        <Button size="icon" variant="secondary" className="h-12 w-12 rounded-full" onPress={goBack} accessibilityLabel="Close">
          <ButtonIcon as={X} className="h-6 w-6" />
        </Button>
        <Text className="flex-1 text-center font-label" accessibilityRole="header">
          Add a book
        </Text>
        <Box className="w-12" />
      </HStack>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="gap-6 px-4 pb-6">
        <VStack className="gap-1">
          <Input className="h-12 rounded-full border-0 bg-secondary px-2" isInvalid={state.status === 'error'}>
            <InputSlot className="pl-2">
              <InputIcon as={Link} />
            </InputSlot>
            <InputField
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
            />
          </Input>
          {state.status === 'error' ? (
            <Text size="sm" className="px-4 text-destructive">
              {state.error}
            </Text>
          ) : null}
        </VStack>

        {video ? (
          <VStack className="gap-6">
            <Cover uri={video.thumbnailUrl} aspectRatio={16 / 9} />
            <VStack className="items-center gap-1">
              <Heading size="xl" className="text-center font-heading font-normal" numberOfLines={3}>
                {video.title}
              </Heading>
              <Text className="text-center">{video.author}</Text>
              <Text size="sm" className="text-center text-muted-foreground">
                {[video.durationSec > 0 ? formatDuration(video.durationSec) : null, chapters.length > 1 ? `${chapters.length} chapters` : null]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            </VStack>
            <VStack className="gap-2">
              <Button size="lg" className="h-12 rounded-full" isDisabled={saving} onPress={() => void save()}>
                {saving ? <ButtonSpinner /> : null}
                <ButtonText>{alreadyAdded ? 'Open book' : 'Add to library'}</ButtonText>
              </Button>
              {pendingBookId ? <AudioStatus bookId={pendingBookId} /> : null}
            </VStack>
          </VStack>
        ) : (
          <Button size="lg" className="h-12 rounded-full" isDisabled={url.trim().length === 0 || state.status === 'loading'} onPress={() => void fetchVideo(url)}>
            {state.status === 'loading' ? <ButtonSpinner /> : null}
            <ButtonText>Find video</ButtonText>
          </Button>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
