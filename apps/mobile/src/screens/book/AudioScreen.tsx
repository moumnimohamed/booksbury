import { useLocalSearchParams } from 'expo-router';
import Link from 'lucide-react-native/icons/link';
import MonitorPlay from 'lucide-react-native/icons/monitor-play';
import Music from 'lucide-react-native/icons/music';
import X from 'lucide-react-native/icons/x';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet } from 'react-native';

import { OptionRows, type OptionRow } from '@/components/audiobook/OptionRows';
import { Box } from '@/components/ui/Box';
import { Button } from '@/components/ui/Button';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Screen } from '@/components/ui/Screen';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useBook } from '@/hooks/useLibrary';
import { audioSourceService, supportsLocalFiles } from '@/services/audio/audioSourceService';
import { playerService } from '@/services/audio/playerService';
import { useAudioDownloadStore } from '@/store/audioDownloadStore';
import { useLibraryStore } from '@/store/libraryStore';
import { space } from '@/theme/tokens';
import type { AudioSource } from '@/types/audiobook';
import { formatMegabytes } from '@/utils/bookFormat';
import { errorMessage } from '@/utils/errors';

const styles = StyleSheet.create({
  content: { gap: space[5], paddingHorizontal: space[4], paddingTop: space[2], paddingBottom: space[5] },
});

/** Where the audio of a book comes from: a YouTube download, a file or a direct link. */
export const AudioScreen = () => {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const book = useBook(id);
  const setAudioSource = useLibraryStore((state) => state.setAudioSource);
  const download = useAudioDownloadStore((state) => state.activeDownloads[id]);
  const downloadError = useAudioDownloadStore((state) => state.downloadErrors[id]);
  const startDownload = useAudioDownloadStore((state) => state.start);
  const cancelDownload = useAudioDownloadStore((state) => state.cancel);
  const [audioLink, setAudioLink] = useState(book?.audioSource?.kind === 'remote' ? book.audioSource.url : '');
  const [audioError, setAudioError] = useState<string | null>(null);
  const [isOpeningFile, setIsOpeningFile] = useState(false);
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
    setAudioError(null);
    setIsOpeningFile(true);
    try {
      const source = await audioSourceService.pickFile(book.id);
      if (source) await attach(source);
    } catch (caught) {
      setAudioError(errorMessage(caught, t('book.audioAttachFailed')));
    } finally {
      setIsOpeningFile(false);
    }
  };

  const handleApplyLink = async (): Promise<void> => {
    setAudioError(null);
    try {
      await attach(audioSourceService.fromUrl(audioLink));
    } catch (caught) {
      setAudioError(errorMessage(caught, t('book.audioAttachFailed')));
    }
  };

  const handleChangeLink = (value: string): void => {
    setAudioLink(value);
    setAudioError(null);
  };

  const actions: OptionRow[] = [];
  if (supportsLocalFiles && book.videoId && !download) {
    actions.push({
      icon: MonitorPlay,
      title: book.audioSource ? t('book.downloadAgainFromYouTube') : t('book.downloadFromYouTube'),
      onPress: () => void startDownload(book.id),
    });
  }
  if (supportsLocalFiles) {
    actions.push({
      icon: Music,
      title: isOpeningFile ? t('book.openingFile') : t('book.chooseFile'),
      disabled: isOpeningFile || !!download,
      onPress: () => void chooseFile(),
    });
  }
  if (book.audioSource) actions.push({ icon: X, title: t('book.removeAudio'), onPress: () => void attach(null) });

  return (
    <Screen header={<ScreenHeader title={t('book.audioTitle')} leading="back" />}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        <Text variant="headline" align="center">
          {book.audioSource ? audioSourceService.describe(book.audioSource) : t('book.noAudioYet')}
        </Text>

        {!!download && (
          <Box gap={2}>
            <ProgressBar value={download.totalBytes > 0 ? download.receivedBytes / download.totalBytes : 0} accessibilityLabel={t('book.audioDownload')} />
            <Text variant="label" color="inkMuted" align="center">
              {download.totalBytes > 0
                ? t('book.downloadProgress', { received: formatMegabytes(download.receivedBytes), total: formatMegabytes(download.totalBytes) })
                : t('book.findingAudio')}
            </Text>
            <Button variant="ghost" label={t('book.cancelDownload')} onPress={() => cancelDownload(book.id)} />
          </Box>
        )}

        {!!downloadError && (
          <Text variant="label" color="danger" align="center">
            {downloadError}
          </Text>
        )}

        {actions.length > 0 && <OptionRows items={actions} />}

        <Box gap={3}>
          <TextField
            pill
            icon={Link}
            value={audioLink}
            onChangeText={handleChangeLink}
            placeholder={t('book.audioLinkPlaceholder')}
            accessibilityLabel={t('book.audioLinkLabel')}
            errorText={audioError}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
          />
          <Button variant="neutral" label={t('book.useThisLink')} disabled={audioLink.trim().length === 0} onPress={() => void handleApplyLink()} />
        </Box>

        <Text variant="caption" color="inkSubtle" align="center">
          {t('book.downloadRights')}
        </Text>
      </ScrollView>
    </Screen>
  );
};
