import { Check, Search } from 'lucide-react-native';
import { useState } from 'react';

import { Box } from '@/components/ui/box';
import { Card } from '@/components/ui/card';
import { Divider } from '@/components/ui/divider';
import { Heading } from '@/components/ui/heading';
import { Icon } from '@/components/ui/icon';
import { Input, InputField, InputIcon, InputSlot } from '@/components/ui/input';
import { Pressable } from '@/components/ui/pressable';
import { ScrollView } from '@/components/ui/scroll-view';
import { Text } from '@/components/ui/text';
import { playerService } from '@/services/audio/playerService';
import { TRANSLATION_LANGUAGES } from '@/services/translation/translationService';
import { APP_THEMES, useSettingsStore, WHISPER_MODELS, type AppThemeName, type WhisperModelName } from '@/store/settingsStore';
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

/** Every setting that is chosen from a list. */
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

/** Actionsheet content listing the options of one setting. Picking one saves it and closes the sheet. */
export function SettingChoiceSheet({ choiceKey, onClose }: SettingChoiceSheetProps) {
  // Subscribing re-renders the sheet when the value changes elsewhere.
  useSettingsStore();
  const config: ChoiceConfig = SETTING_CHOICES[choiceKey];
  const current = config.read();
  const [filter, setFilter] = useState('');
  const long = config.choices.length > FILTER_FROM;
  const needle = filter.trim().toLowerCase();
  const shown = needle ? config.choices.filter((choice) => choice.label.toLowerCase().includes(needle)) : config.choices;

  return (
    <Box className="shrink gap-4 px-4 pt-3">
      <Heading size="xl" className="font-heading font-normal">
        {config.title}
      </Heading>
      {long ? (
        <Input className="h-12 rounded-full border-0 bg-secondary px-2">
          <InputSlot className="pl-2">
            <InputIcon as={Search} />
          </InputSlot>
          <InputField value={filter} onChangeText={setFilter} placeholder="Find" accessibilityLabel="Find" autoCorrect={false} />
        </Input>
      ) : null}
      <ScrollView className="grow-0" keyboardShouldPersistTaps="handled" contentContainerClassName="pb-6">
        <Card className="rounded-2xl bg-secondary p-0">
          {shown.map((choice, index) => (
            <Pressable
              key={choice.value}
              onPress={() => {
                config.write(choice.value);
                onClose();
              }}
              accessibilityRole="radio"
              accessibilityState={{ checked: choice.value === current }}
              className="data-[active=true]:opacity-60">
              {index > 0 ? <Divider className="ml-4 bg-border" /> : null}
              <Box className="min-h-14 flex-row items-center gap-3 px-4">
                <Text className="flex-1">{choice.label}</Text>
                {choice.detail ? (
                  <Text size="sm" className="text-muted-foreground">
                    {choice.detail}
                  </Text>
                ) : null}
                {choice.value === current ? <Icon as={Check} size="lg" className="text-brand" /> : <Box className="w-5" />}
              </Box>
            </Pressable>
          ))}
        </Card>
      </ScrollView>
    </Box>
  );
}
