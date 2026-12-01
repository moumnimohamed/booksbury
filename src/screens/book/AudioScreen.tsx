import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { ListGroup, ListRow } from '@/components/ui/ListRow';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { RoundIconButton } from '@/components/ui/RoundIconButton';
import { Screen } from '@/components/ui/Screen';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { TextField } from '@/components/ui/TextField';
import { useBook } from '@/hooks/useLibrary';
import { audioSourceService, supportsLocalFiles } from '@/services/audio/audioSourceService';
import { playerService } from '@/services/audio/playerService';
import { useAudioDownloadStore } from '@/store/audioDownloadStore';
import { useLibraryStore } from '@/store/libraryStore';
import { useTheme } from '@/theme';
import type { AudioSource } from '@/types/audiobook';

import { useGoBack } from './useGoBack';

const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : 'The audio could not be attached.';

const megabytes = (bytes: number): string => `${Math.round(bytes / (1024 * 1024))} MB`;

/** Where the audio of a book comes from: a YouTube download, a file or a direct link. */
export function AudioScreen() {
  const goBack = useGoBack();
  const { spacing } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const book = useBook(id);
  const setAudioSource = useLibraryStore((state) => state.setAudioSource);
  const download = useAudioDownloadStore((state) => state.active[id]);
  const downloadError = useAudioDownloadStore((state) => state.errors[id]);
  const startDownload = useAudioDownloadStore((state) => state.start);
  const cancelDownload = useAudioDownloadStore((state) => state.cancel);
  const [link, setLink] = useState(book?.audioSource?.kind === 'remote' ? book.audioSource.url : '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!book) return null;

  const attach = async (source: AudioSource | null): Promise<void> => {
    await setAudioSource(book.id, source);
    if (source) {
      await playerService.reloadIfLoaded(book.id);
    } else {
      await playerService.stopIfPlaying(book.id);
    }
  };

  const chooseFile = async (): Promise<void> => {
    setError(null);
    setBusy(true);
    try {
      const source = await audioSourceService.pickFile(book.id);
      if (source) await attach(source);
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  };

  const applyLink = async (): Promise<void> => {
    setError(null);
    try {
      await attach(audioSourceService.fromUrl(link));
    } catch (caught) {
      setError(messageOf(caught));
    }
  };

  return (
    <Screen bottomInset>
      <ScreenHeader title="Audio" left={<RoundIconButton icon="arrow-left" label="Back" onPress={goBack} />} />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: spacing.screen, paddingBottom: spacing.xl, gap: spacing.xl }}>
        <AppText variant="heading" align="center">
          {book.audioSource ? audioSourceService.describe(book.audioSource) : 'No audio yet'}
        </AppText>

        {download ? (
          <View style={{ gap: spacing.sm }}>
            <ProgressBar value={download.totalBytes > 0 ? download.receivedBytes / download.totalBytes : 0} />
            <AppText variant="caption" color="textSecondary" align="center">
              {download.totalBytes > 0
                ? `${megabytes(download.receivedBytes)} of ${megabytes(download.totalBytes)}`
                : 'Finding the audio'}
            </AppText>
            <Button label="Cancel download" variant="ghost" onPress={() => cancelDownload(book.id)} />
          </View>
        ) : null}

        {downloadError ? (
          <AppText variant="caption" color="error" align="center">
            {downloadError}
          </AppText>
        ) : null}

        <ListGroup>
          {supportsLocalFiles && book.videoId && !download ? (
            <ListRow
              icon="youtube"
              title={book.audioSource ? 'Download again from YouTube' : 'Download from YouTube'}
              onPress={() => void startDownload(book.id)}
              trailing={<View />}
            />
          ) : null}
          {supportsLocalFiles ? (
            <ListRow
              icon="music"
              title={busy ? 'Opening…' : 'Choose a file'}
              disabled={busy || !!download}
              onPress={() => void chooseFile()}
              trailing={<View />}
            />
          ) : null}
          {book.audioSource ? (
            <ListRow icon="close" title="Remove audio" onPress={() => void attach(null)} trailing={<View />} />
          ) : null}
        </ListGroup>

        <View style={{ gap: spacing.md }}>
          <TextField
            icon="link"
            value={link}
            onChangeText={(value) => {
              setLink(value);
              setError(null);
            }}
            placeholder="Direct audio link (.mp3, .m4a)"
            accessibilityLabel="Direct audio link"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            error={error}
          />
          <Button label="Use this link" variant="secondary" disabled={link.trim().length === 0} onPress={() => void applyLink()} />
        </View>

        <AppText variant="caption" color="textSecondary" align="center">
          Only download what you have the right to keep.
        </AppText>
      </ScrollView>
    </Screen>
  );
}
