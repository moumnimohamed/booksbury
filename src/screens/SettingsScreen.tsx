import Constants from 'expo-constants';
import { openBrowserAsync } from 'expo-web-browser';
import { useState, type ReactNode } from 'react';
import { Alert, ScrollView, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { OptionChips } from '@/components/ui/OptionChips';
import { Screen } from '@/components/ui/Screen';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { TextField } from '@/components/ui/TextField';
import { audioSourceService } from '@/services/audio/audioSourceService';
import { playerService } from '@/services/audio/playerService';
import { clearNamespace } from '@/services/storage/keyValueStore';
import { youtubeService } from '@/services/youtube/youtubeService';
import { useLibraryStore } from '@/store/libraryStore';
import { useProgressStore } from '@/store/progressStore';
import { useSettingsStore } from '@/store/settingsStore';
import { useTheme } from '@/theme';
import { PLAYBACK_RATES, SKIP_INTERVALS } from '@/types/audiobook';

const API_KEY_GUIDE = 'https://developers.google.com/youtube/v3/getting-started';

function Section({ title, children }: { title: string; children: ReactNode }) {
  const { spacing } = useTheme();
  return (
    <View style={{ gap: spacing.md }}>
      <AppText variant="heading" accessibilityRole="header">
        {title}
      </AppText>
      {children}
    </View>
  );
}

function Hint({ children }: { children: ReactNode }) {
  return (
    <AppText variant="caption" color="textSecondary">
      {children}
    </AppText>
  );
}

/** Settings: YouTube access, playback preferences and local data. */
export function SettingsScreen() {
  const { spacing } = useTheme();
  const settings = useSettingsStore();
  const bookCount = useLibraryStore((state) => state.order.length);
  const [apiKey, setApiKey] = useState(settings.youtubeApiKey ?? '');
  const [savedNotice, setSavedNotice] = useState(false);

  const saveApiKey = (): void => {
    settings.setYoutubeApiKey(apiKey);
    youtubeService.clearCache();
    setSavedNotice(true);
  };

  const clearData = async (): Promise<void> => {
    await playerService.stop();
    Object.values(useLibraryStore.getState().books).forEach((book) => audioSourceService.discard(book.audioSource));
    useLibraryStore.getState().clear();
    useProgressStore.getState().clear();
    settings.reset();
    setApiKey('');
    await clearNamespace();
  };

  const confirmClear = (): void => {
    Alert.alert('Delete everything?', 'All audiobooks, attached audio files, progress and settings are removed from this device.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => void clearData() },
    ]);
  };

  return (
    <Screen>
      <ScreenHeader title="Settings" />
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: spacing.screen, paddingBottom: spacing.xl, gap: spacing.section }}>
        <Section title="YouTube">
          <TextField
            label="YouTube Data API key"
            value={apiKey}
            onChangeText={(value) => {
              setApiKey(value);
              setSavedNotice(false);
            }}
            placeholder="Paste your key"
            autoCapitalize="none"
            autoCorrect={false}
            secureTextEntry
          />
          <Hint>
            With a key, imports include the description, duration and chapters, and Explore can search YouTube. Without
            one, only the title and channel are fetched. The key is stored on this device only.
          </Hint>
          <View style={{ flexDirection: 'row', gap: spacing.md }}>
            <Button label={savedNotice ? 'Saved' : 'Save Key'} variant="accent" fill onPress={saveApiKey} />
            <Button label="How to Get a Key" variant="outline" fill onPress={() => void openBrowserAsync(API_KEY_GUIDE)} />
          </View>
        </Section>

        <Section title="Playback">
          <Hint>Default speed</Hint>
          <OptionChips
            options={PLAYBACK_RATES}
            selected={settings.playbackRate}
            onSelect={(rate) => playerService.setRate(rate)}
            format={(rate) => `${rate}x`}
          />
          <Hint>Skip back</Hint>
          <OptionChips
            options={SKIP_INTERVALS}
            selected={settings.skipBackSec}
            onSelect={settings.setSkipBackSec}
            format={(seconds) => `${seconds}s`}
          />
          <Hint>Skip forward</Hint>
          <OptionChips
            options={SKIP_INTERVALS}
            selected={settings.skipForwardSec}
            onSelect={settings.setSkipForwardSec}
            format={(seconds) => `${seconds}s`}
          />
        </Section>

        <Section title="Audio sources">
          <Hint>
            Booksbury reads titles, descriptions and chapters from YouTube. It does not extract audio from YouTube
            videos. Each book plays from an audio file or a direct audio link that you attach and have the right to use.
          </Hint>
        </Section>

        <Section title="Data">
          <Hint>
            {bookCount} {bookCount === 1 ? 'audiobook' : 'audiobooks'} stored on this device. No account is needed.
          </Hint>
          <Button label="Delete All Data" variant="danger" icon="trash" onPress={confirmClear} />
        </Section>

        <AppText variant="micro" color="textSecondary" align="center">
          Booksbury {Constants.expoConfig?.version ?? ''}
        </AppText>
      </ScrollView>
    </Screen>
  );
}
