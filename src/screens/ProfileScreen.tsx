import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { ListGroup, ListRow } from '@/components/ui/ListRow';
import { Screen } from '@/components/ui/Screen';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { useBottomSpace } from '@/hooks/useBottomSpace';
import { audioSourceService } from '@/services/audio/audioSourceService';
import { playerService } from '@/services/audio/playerService';
import { coverService } from '@/services/cover/coverService';
import { clearNamespace } from '@/services/storage/keyValueStore';
import { transcriptService } from '@/services/transcript/transcriptService';
import { youtubeService } from '@/services/youtube/youtubeService';
import { useFlashcardStore } from '@/store/flashcardStore';
import { useLibraryStore } from '@/store/libraryStore';
import { useProgressStore } from '@/store/progressStore';
import { useSettingsStore } from '@/store/settingsStore';
import { useTranscriptStore } from '@/store/transcriptStore';
import { languageName } from '@/services/translation/translationService';
import { useTheme } from '@/theme';
import { confirmDestructive } from '@/utils/confirm';

import { SettingChoiceSheet, type SettingChoiceKey } from './SettingChoiceSheet';

/** Profile (Figma tab 4): listening preferences, text, genres and local data. */
export function ProfileScreen() {
  const router = useRouter();
  const { spacing } = useTheme();
  const bottomSpace = useBottomSpace();
  const settings = useSettingsStore();
  const bookCount = useLibraryStore((state) => state.order.length);
  const [choice, setChoice] = useState<SettingChoiceKey | null>(null);

  const clearData = async (): Promise<void> => {
    await playerService.stop();
    Object.values(useLibraryStore.getState().books).forEach((book) => {
      audioSourceService.discard(book.audioSource);
      coverService.discard(book.cover);
    });
    useFlashcardStore.getState().clear();
    transcriptService.clear();
    useTranscriptStore.setState({ transcripts: {}, errors: {} });
    youtubeService.clearCache();
    useLibraryStore.getState().clear();
    useProgressStore.getState().clear();
    settings.reset();
    await clearNamespace();
  };

  const confirmClear = async (): Promise<void> => {
    const confirmed = await confirmDestructive({
      title: 'Delete everything?',
      message: 'Books, audio files, text, flashcards, progress and settings are removed from this device.',
      confirmLabel: 'Delete',
    });
    if (confirmed) await clearData();
  };

  const open = (key: SettingChoiceKey): void => setChoice(key);

  return (
    <Screen>
      <ScreenHeader title="Profile" />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: spacing.screen, paddingBottom: bottomSpace, gap: spacing.xl }}>
        <ListGroup title="Appearance">
          <ListRow
            icon="image"
            title="Theme"
            value={{ system: 'System', white: 'White', dark: 'Dark' }[settings.appTheme]}
            onPress={() => open('theme')}
          />
        </ListGroup>

        <ListGroup title="Listening">
          <ListRow icon="speed" title="Speed" value={`${settings.playbackRate}x`} onPress={() => open('speed')} />
          <ListRow icon="rotate-left" title="Skip back" value={`${settings.skipBackSec}s`} onPress={() => open('skip-back')} />
          <ListRow
            icon="rotate-right"
            title="Skip forward"
            value={`${settings.skipForwardSec}s`}
            onPress={() => open('skip-forward')}
          />
        </ListGroup>

        <ListGroup title="Books">
          <ListRow
            icon="grid"
            title="Favourite genres"
            value={settings.favoriteGenres.length > 0 ? String(settings.favoriteGenres.length) : 'None'}
            onPress={() => router.push({ pathname: '/onboarding', params: { edit: '1' } })}
          />
          <ListRow icon="globe" title="Translate flashcards to" value={languageName(settings.translateTo)} onPress={() => open('translate')} />
          <ListRow icon="text" title="Speech-to-text" value={settings.whisperModel === 'tiny' ? 'Fast' : 'Accurate'} onPress={() => open('whisper')} />
        </ListGroup>

        <ListGroup title="This device">
          <ListRow icon="bookmark" title="Books" value={String(bookCount)} />
          <ListRow icon="trash" title="Delete all data" tone="danger" onPress={() => void confirmClear()} />
        </ListGroup>

        <AppText variant="caption" color="textSecondary" align="center">
          Booksbury {Constants.expoConfig?.version ?? ''}
        </AppText>
      </ScrollView>
      <BottomSheet visible={choice !== null} onClose={() => setChoice(null)}>
        {choice ? <SettingChoiceSheet choiceKey={choice} onClose={() => setChoice(null)} /> : null}
      </BottomSheet>
    </Screen>
  );
}
