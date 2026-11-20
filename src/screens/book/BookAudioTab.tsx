import { useState } from 'react';
import { Alert, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { TextField } from '@/components/ui/TextField';
import { audioSourceService, supportsLocalFiles } from '@/services/audio/audioSourceService';
import { playerService } from '@/services/audio/playerService';
import { useLibraryStore } from '@/store/libraryStore';
import { useProgressStore } from '@/store/progressStore';
import { useTheme } from '@/theme';
import type { Audiobook, AudioSource } from '@/types/audiobook';

type BookAudioTabProps = {
  book: Audiobook;
  onDeleted: () => void;
};

const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : 'The audio could not be attached.';

/** Where the audio of the book is attached, replaced or removed. */
export function BookAudioTab({ book, onDeleted }: BookAudioTabProps) {
  const { colors, dimensions, radius, spacing } = useTheme();
  const setAudioSource = useLibraryStore((state) => state.setAudioSource);
  const removeBook = useLibraryStore((state) => state.removeBook);
  const [link, setLink] = useState(book.audioSource?.kind === 'remote' ? book.audioSource.url : '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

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

  const deleteBook = async (): Promise<void> => {
    await playerService.stopIfPlaying(book.id);
    await useProgressStore.getState().removeProgress(book.id);
    await removeBook(book.id);
    onDeleted();
  };

  const confirmDelete = (): void => {
    Alert.alert('Delete this audiobook?', 'Its chapters, progress and attached audio file are removed from this device.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => void deleteBook() },
    ]);
  };

  return (
    <View style={{ gap: spacing.component }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.md,
          padding: spacing.md,
          borderRadius: radius.lg,
          borderWidth: dimensions.borderWidth,
          borderColor: book.audioSource ? colors.borderActive : colors.border,
          backgroundColor: book.audioSource ? colors.surface : undefined,
        }}>
        <Icon name={book.audioSource ? 'tick' : 'music'} color={book.audioSource ? 'accent' : 'textSecondary'} />
        <View style={{ flex: 1 }}>
          <AppText variant="subheading" numberOfLines={1}>
            {book.audioSource ? 'Audio attached' : 'No audio attached'}
          </AppText>
          <AppText variant="caption" color="textSecondary" numberOfLines={1}>
            {book.audioSource
              ? audioSourceService.describe(book.audioSource)
              : 'Attach a file or a link to listen to this book.'}
          </AppText>
        </View>
      </View>

      <AppText variant="caption" color="textSecondary">
        Booksbury takes the title and chapters from YouTube but does not extract audio from YouTube videos. Use an audio
        file or a direct audio link that you have the right to play.
      </AppText>

      {supportsLocalFiles ? (
        <Button
          label={book.audioSource?.kind === 'file' ? 'Replace Audio File' : 'Choose Audio File'}
          icon="music"
          variant="accent"
          loading={busy}
          onPress={() => void chooseFile()}
        />
      ) : null}

      <View style={{ gap: spacing.md }}>
        <TextField
          label="Direct audio link"
          value={link}
          onChangeText={(value) => {
            setLink(value);
            setError(null);
          }}
          placeholder="https://example.com/book.mp3"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          error={error}
        />
        <Button label="Use This Link" icon="link" disabled={link.trim().length === 0} onPress={() => void applyLink()} />
      </View>

      {book.audioSource ? (
        <Button label="Remove Audio" variant="outline" onPress={() => void attach(null)} />
      ) : null}
      <Button label="Delete Audiobook" variant="danger" icon="trash" onPress={confirmDelete} />
    </View>
  );
}
