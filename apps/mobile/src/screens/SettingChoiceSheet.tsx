import type { ParseKeys, TFunction } from 'i18next';
import Check from 'lucide-react-native/icons/check';
import Search from 'lucide-react-native/icons/search';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';

import { Box } from '@/components/ui/Box';
import { Divider } from '@/components/ui/Divider';
import { Icon } from '@/components/ui/Icon';
import { SheetScrollView } from '@/components/ui/SheetScrollView';
import { Tap } from '@/components/ui/Tap';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useAudience } from '@/hooks/useAudience';
import { switchLanguage } from '@/services/app/languageSwitch';
import { playerService } from '@/services/audio/playerService';
import { TRANSLATION_LANGUAGES } from '@/services/translation/translationService';
import { useSettingsStore, WHISPER_MODELS, type WhisperModelName } from '@/store/settingsStore';
import { space } from '@/theme/tokens';
import { PLAYBACK_RATES, SKIP_INTERVALS, type PlaybackRate, type SkipInterval } from '@/types/audiobook';
import { APP_LANGUAGES, LANGUAGE_MARKS, type AppLanguage } from '@/utils/appLanguage';

const CHECK_SIZE = 20;

const styles = StyleSheet.create({
  root: { flexShrink: 1 },
  list: { flexGrow: 0 },
  listContent: { paddingBottom: space[5] },
  group: { overflow: 'hidden' },
  checkSlot: { width: CHECK_SIZE },
});

type Choice = { value: string; label: string; detail?: string };

type ChoiceConfig = {
  titleKey: ParseKeys;
  /** The options, with their labels in the language of `t`: built when the sheet renders, never at import. */
  choices: (t: TFunction) => Choice[];
  read: () => string;
  write: (value: string) => void;
};

const WHISPER_LABELS = {
  tiny: { labelKey: 'profile.whisperFast', sizeMb: 75 },
  base: { labelKey: 'profile.whisperAccurate', sizeMb: 142 },
} as const satisfies Record<WhisperModelName, { labelKey: ParseKeys; sizeMb: number }>;

const skipChoices = (t: TFunction): Choice[] => SKIP_INTERVALS.map((seconds) => ({ value: String(seconds), label: t('profile.seconds', { count: seconds }) }));

/** Every setting that is chosen from a list. The theme is a segmented control in Profile. */
export const SETTING_CHOICES = {
  speed: {
    titleKey: 'profile.speed',
    choices: (t) => PLAYBACK_RATES.map((rate) => ({ value: String(rate), label: t('profile.speedValue', { rate }) })),
    read: () => String(useSettingsStore.getState().playbackRate),
    write: (value: string) => playerService.setRate(Number(value) as PlaybackRate),
  },
  'skip-back': {
    titleKey: 'profile.skipBack',
    choices: skipChoices,
    read: () => String(useSettingsStore.getState().skipBackSec),
    write: (value: string) => useSettingsStore.getState().setSkipBackSec(Number(value) as SkipInterval),
  },
  'skip-forward': {
    titleKey: 'profile.skipForward',
    choices: skipChoices,
    read: () => String(useSettingsStore.getState().skipForwardSec),
    write: (value: string) => useSettingsStore.getState().setSkipForwardSec(Number(value) as SkipInterval),
  },
  language: {
    titleKey: 'language.setting',
    // Each language in its own script, whatever the app language is.
    choices: () => APP_LANGUAGES.map((language) => ({ value: language, label: LANGUAGE_MARKS[language].name })),
    read: () => useSettingsStore.getState().language,
    write: (value: string) => void switchLanguage(value as AppLanguage),
  },
  translate: {
    titleKey: 'profile.translateTo',
    choices: () => TRANSLATION_LANGUAGES.map((language) => ({ value: language.code, label: language.name })),
    read: () => useSettingsStore.getState().translateTo,
    write: (value: string) => useSettingsStore.getState().setTranslateTo(value),
  },
  whisper: {
    titleKey: 'profile.whisperModel',
    choices: (t) =>
      WHISPER_MODELS.map((model) => ({
        value: model,
        label: t(WHISPER_LABELS[model].labelKey),
        detail: t('profile.downloadSize', { size: WHISPER_LABELS[model].sizeMb }),
      })),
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

/** Content of a `Sheet` listing the options of one setting. Picking one saves it and closes the sheet. */
export const SettingChoiceSheet = ({ choiceKey, onClose }: SettingChoiceSheetProps) => {
  // Subscribing re-renders the sheet when the value changes elsewhere.
  useSettingsStore();
  const { t } = useTranslation();
  const { touch } = useAudience();
  const config: ChoiceConfig = SETTING_CHOICES[choiceKey];
  const currentValue = config.read();
  const [optionFilter, setOptionFilter] = useState('');
  const choices = config.choices(t);
  const isLongList = choices.length > FILTER_FROM;
  const needle = optionFilter.trim().toLowerCase();
  const shownChoices = needle ? choices.filter((choice) => choice.label.toLowerCase().includes(needle)) : choices;

  return (
    <Box px={4} pt={1} gap={4} style={styles.root}>
      <Text variant="title" accessibilityRole="header">
        {t(config.titleKey)}
      </Text>
      {isLongList && (
        <TextField
          pill
          icon={Search}
          value={optionFilter}
          onChangeText={setOptionFilter}
          placeholder={t('common.find')}
          accessibilityLabel={t('common.find')}
          autoCorrect={false}
        />
      )}
      <SheetScrollView style={styles.list} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.listContent}>
        <Box bg="surface100" radius="lg" accessibilityRole="radiogroup" style={styles.group}>
          {shownChoices.map((choice, index) => {
            const isChosen = choice.value === currentValue;
            return (
              <Box key={choice.value}>
                {index > 0 && <Divider inset={space[4]} />}
                <Tap
                  row
                  align="center"
                  gap={3}
                  px={4}
                  pressedBg="surface200"
                  style={{ minHeight: touch + space[2] }}
                  onPress={() => {
                    config.write(choice.value);
                    onClose();
                  }}
                  accessibilityRole="radio"
                  accessibilityLabel={choice.detail ? `${choice.label}, ${choice.detail}` : choice.label}
                  accessibilityState={{ checked: isChosen }}>
                  <Text flex>{choice.label}</Text>
                  {!!choice.detail && (
                    <Text variant="caption" color="inkMuted">
                      {choice.detail}
                    </Text>
                  )}
                  {/* The chosen row is marked by an ink check, not a yellow fill. */}
                  <Box style={styles.checkSlot}>{isChosen && <Icon as={Check} size={CHECK_SIZE} />}</Box>
                </Tap>
              </Box>
            );
          })}
        </Box>
      </SheetScrollView>
    </Box>
  );
};
