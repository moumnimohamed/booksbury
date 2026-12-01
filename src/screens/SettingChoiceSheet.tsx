import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Icon } from '@/components/ui/Icon';
import { ListGroup, ListRow } from '@/components/ui/ListRow';
import { TextField } from '@/components/ui/TextField';
import { playerService } from '@/services/audio/playerService';
import { TRANSLATION_LANGUAGES } from '@/services/translation/translationService';
import { APP_THEMES, useSettingsStore, WHISPER_MODELS, type AppThemeName, type WhisperModelName } from '@/store/settingsStore';
import { useTheme } from '@/theme';
import { PLAYBACK_RATES, SKIP_INTERVALS, type PlaybackRate, type SkipInterval } from '@/types/audiobook';

type Choice = { value: string; label: string; detail?: string };

type ChoiceConfig = {
  title: string;
  choices: Choice[];
  read: () => string;
  write: (value: string) => void;
};

const whisperLabels: Record<WhisperModelName, { label: string; detail: string }> = {
  tiny: { label: 'Fast', detail: '75 MB download' },
  base: { label: 'Accurate', detail: '142 MB download' },
};

const themeLabels: Record<AppThemeName, { label: string; detail?: string }> = {
  system: { label: 'System', detail: 'Follows the phone' },
  white: { label: 'White' },
  dark: { label: 'Dark' },
};

/** Every setting that is chosen from a short list. */
export const SETTING_CHOICES = {
  theme: {
    title: 'Theme',
    choices: APP_THEMES.map((theme) => ({ value: theme, ...themeLabels[theme] })),
    read: () => useSettingsStore.getState().appTheme,
    write: (value: string) => useSettingsStore.getState().setAppTheme(value as AppThemeName),
  },
  speed: {
    title: 'Speed',
    choices: PLAYBACK_RATES.map((rate) => ({ value: String(rate), label: `${rate}x` })),
    read: () => String(useSettingsStore.getState().playbackRate),
    write: (value: string) => playerService.setRate(Number(value) as PlaybackRate),
  },
  'skip-back': {
    title: 'Skip back',
    choices: SKIP_INTERVALS.map((seconds) => ({ value: String(seconds), label: `${seconds} seconds` })),
    read: () => String(useSettingsStore.getState().skipBackSec),
    write: (value: string) => useSettingsStore.getState().setSkipBackSec(Number(value) as SkipInterval),
  },
  'skip-forward': {
    title: 'Skip forward',
    choices: SKIP_INTERVALS.map((seconds) => ({ value: String(seconds), label: `${seconds} seconds` })),
    read: () => String(useSettingsStore.getState().skipForwardSec),
    write: (value: string) => useSettingsStore.getState().setSkipForwardSec(Number(value) as SkipInterval),
  },
  translate: {
    title: 'Translate flashcards to',
    choices: TRANSLATION_LANGUAGES.map((language) => ({ value: language.code, label: language.name })),
    read: () => useSettingsStore.getState().translateTo,
    write: (value: string) => useSettingsStore.getState().setTranslateTo(value),
  },
  whisper: {
    title: 'Speech-to-text',
    choices: WHISPER_MODELS.map((model) => ({ value: model, ...whisperLabels[model] })),
    read: () => useSettingsStore.getState().whisperModel,
    write: (value: string) => useSettingsStore.getState().setWhisperModel(value as WhisperModelName),
  },
} satisfies Record<string, ChoiceConfig>;

export type SettingChoiceKey = keyof typeof SETTING_CHOICES;

type SettingChoiceSheetProps = {
  choiceKey: SettingChoiceKey;
  onClose: () => void;
};

/** Lists longer than this get a filter field, like the 250 translation languages. */
const FILTER_FROM = 12;

/** Bottom sheet content listing the options of one setting. Picking one saves it and closes the sheet. */
export function SettingChoiceSheet({ choiceKey, onClose }: SettingChoiceSheetProps) {
  const { spacing } = useTheme();
  // Subscribing re-renders the sheet when the value changes elsewhere.
  useSettingsStore();

  const config: ChoiceConfig = SETTING_CHOICES[choiceKey];
  const current = config.read();
  const [filter, setFilter] = useState('');
  const long = config.choices.length > FILTER_FROM;
  const needle = filter.trim().toLowerCase();
  const shown = needle ? config.choices.filter((choice) => choice.label.toLowerCase().includes(needle)) : config.choices;

  return (
    <View style={{ flexShrink: 1, padding: spacing.screen, paddingTop: spacing.md, paddingBottom: 0, gap: spacing.lg }}>
      <AppText variant="title" accessibilityRole="header">
        {config.title}
      </AppText>
      {long ? (
        <TextField icon="search" value={filter} onChangeText={setFilter} placeholder="Find" accessibilityLabel="Find" autoCorrect={false} />
      ) : null}
      <ScrollView style={{ flexGrow: 0 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: spacing.xl }}>
        <ListGroup>
          {shown.map((choice) => (
            <ListRow
              key={choice.value}
              title={choice.label}
              value={choice.detail}
              onPress={() => {
                config.write(choice.value);
                onClose();
              }}
              trailing={choice.value === current ? <Icon name="tick" size={20} color="accent" /> : <View />}
            />
          ))}
        </ListGroup>
      </ScrollView>
    </View>
  );
}
