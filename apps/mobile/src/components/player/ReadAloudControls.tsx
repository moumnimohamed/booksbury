import SkipBack from 'lucide-react-native/icons/skip-back';
import SkipForward from 'lucide-react-native/icons/skip-forward';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Glass } from '@/components/ui/Glass';
import { IconButton } from '@/components/ui/IconButton';
import { Menu } from '@/components/ui/Menu';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Tap } from '@/components/ui/Tap';
import { Text } from '@/components/ui/Text';
import { ENGLISH_VOICES, READ_ALOUD_RATES } from '@/constants/readAloudVoices';
import { readAloudService } from '@/services/speech/readAloudService';
import { useSettingsStore } from '@/store/settingsStore';
import { sizes, space } from '@/theme/tokens';
import type { AppLanguage } from '@/utils/appLanguage';

import { PlayButton } from './PlayButton';

/** The speed and voice pills. Narrower than a `Chip`: five controls share one row on a small phone. */
const PILL_HEIGHT = 36;
const PILL_MIN_WIDTH = 56;
const SKIP_SIZE = 40;
const SKIP_ICON = 22;

const ACCENT_LABELS = { us: 'readAloud.accentUs', gb: 'readAloud.accentGb' } as const;

const styles = StyleSheet.create({
  content: { paddingHorizontal: space[3], paddingVertical: space[3], gap: space[2] },
  // Media controls keep their left-to-right order in Arabic too: "previous" stays on the left, under its arrow.
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', direction: 'ltr' },
  pill: { height: PILL_HEIGHT, minWidth: PILL_MIN_WIDTH, flexShrink: 1 },
  spacer: { width: PILL_MIN_WIDTH },
});

type ReadAloudControlsProps = {
  language: AppLanguage;
  isPlaying: boolean;
  /** Waiting for the voice to make the next sentence: the play button spins. */
  isPreparing: boolean;
  /** The voice cannot run on this build: play is off. */
  isPlayDisabled: boolean;
  sentenceIndex: number;
  sentenceCount: number;
  onTogglePlay: () => void;
  /** A stronger glass, for a reading page that does not follow the app theme. */
  strong?: boolean;
};

/**
 * The glass controls floating over the text read aloud: the sentence
 * progress, then speed, previous sentence, play or pause, next sentence and,
 * for English, the voice. Play is the one yellow of the screen.
 */
export const ReadAloudControls = ({
  language,
  isPlaying,
  isPreparing,
  isPlayDisabled,
  sentenceIndex,
  sentenceCount,
  onTogglePlay,
  strong = false,
}: ReadAloudControlsProps) => {
  const { t } = useTranslation();
  const rate = useSettingsStore((state) => state.readAloudRate);
  const voiceKey = useSettingsStore((state) => state.readAloudVoice);
  const currentVoice = ENGLISH_VOICES.find((voice) => voice.key === voiceKey) ?? ENGLISH_VOICES[0];
  const hasSentences = sentenceCount > 0;

  const handleCycleRate = (): void => {
    const index = READ_ALOUD_RATES.indexOf(rate);
    readAloudService.setRate(READ_ALOUD_RATES[(index + 1) % READ_ALOUD_RATES.length]);
  };

  return (
    <Glass radius="lg" strong={strong} contentStyle={styles.content}>
      <ProgressBar value={hasSentences ? (sentenceIndex + 1) / sentenceCount : 0} accessibilityLabel={t('readAloud.readingProgress')} />
      {hasSentences && (
        <Text variant="caption" color="inkMuted" align="center">
          {t('readAloud.sentenceOf', { current: sentenceIndex + 1, total: sentenceCount })}
        </Text>
      )}
      <View style={styles.controls}>
        <Tap
          center
          px={3}
          bg="surface0"
          border
          radius="pill"
          pressedBg="surface100"
          hitSlop={6}
          onPress={handleCycleRate}
          accessibilityLabel={t('player.speedLabel', { rate })}
          style={styles.pill}>
          <Text variant="label" numberOfLines={1}>
            {t('player.speedValue', { rate })}
          </Text>
        </Tap>
        <IconButton
          icon={SkipBack}
          variant="plain"
          size={SKIP_SIZE}
          iconSize={SKIP_ICON}
          accessibilityLabel={t('readAloud.previousSentence')}
          onPress={() => readAloudService.previousSentence()}
        />
        <PlayButton
          variant="primary"
          size={sizes.playSize}
          isPlaying={isPlaying}
          isBuffering={isPreparing}
          disabled={isPlayDisabled}
          onPress={onTogglePlay}
        />
        <IconButton
          icon={SkipForward}
          variant="plain"
          size={SKIP_SIZE}
          iconSize={SKIP_ICON}
          accessibilityLabel={t('readAloud.nextSentence')}
          onPress={() => readAloudService.nextSentence()}
        />
        {language === 'en' ? (
          <Menu
            placement="above"
            items={ENGLISH_VOICES.map((voice) => ({
              key: voice.key,
              label: t('readAloud.voiceValue', { name: voice.name, accent: t(ACCENT_LABELS[voice.accent]) }),
              isSelected: voice.key === currentVoice.key,
              onPress: () => readAloudService.setEnglishVoice(voice.key),
            }))}
            trigger={(open) => (
              <Tap
                center
                px={3}
                bg="surface0"
                border
                radius="pill"
                pressedBg="surface100"
                hitSlop={6}
                onPress={open}
                accessibilityLabel={t('readAloud.voiceLabel', { name: currentVoice.name })}
                style={styles.pill}>
                <Text variant="label" numberOfLines={1}>
                  {currentVoice.name}
                </Text>
              </Tap>
            )}
          />
        ) : (
          <View style={styles.spacer} />
        )}
      </View>
    </Glass>
  );
};
