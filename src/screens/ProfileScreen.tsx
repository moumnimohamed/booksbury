import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import type { LucideIcon } from 'lucide-react-native';
import AlignLeft from 'lucide-react-native/icons/align-left';
import Bookmark from 'lucide-react-native/icons/bookmark';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import Gauge from 'lucide-react-native/icons/gauge';
import Globe from 'lucide-react-native/icons/globe';
import LayoutGrid from 'lucide-react-native/icons/layout-grid';
import Palette from 'lucide-react-native/icons/palette';
import Pencil from 'lucide-react-native/icons/pencil';
import RotateCcw from 'lucide-react-native/icons/rotate-ccw';
import RotateCw from 'lucide-react-native/icons/rotate-cw';
import Smile from 'lucide-react-native/icons/smile';
import Trash2 from 'lucide-react-native/icons/trash-2';
import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { Dunkey, type DunkeyMood } from '@/components/mascot/Dunkey';
import { SpeechBubble } from '@/components/mascot/SpeechBubble';
import { StreakChip } from '@/components/rewards/StreakChip';
import { XpBar } from '@/components/rewards/XpBar';
import { Box } from '@/components/ui/Box';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Divider } from '@/components/ui/Divider';
import { Icon } from '@/components/ui/Icon';
import { Screen } from '@/components/ui/Screen';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Sheet } from '@/components/ui/Sheet';
import { Switch } from '@/components/ui/Switch';
import { Tap } from '@/components/ui/Tap';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useAudience } from '@/hooks/useAudience';
import { useBottomSpace } from '@/hooks/useBottomSpace';
import { useRewards } from '@/hooks/useRewards';
import { audioSourceService } from '@/services/audio/audioSourceService';
import { playerService } from '@/services/audio/playerService';
import { coverService } from '@/services/cover/coverService';
import { clearNamespace } from '@/services/storage/keyValueStore';
import { transcriptService } from '@/services/transcript/transcriptService';
import { languageName } from '@/services/translation/translationService';
import { youtubeService } from '@/services/youtube/youtubeService';
import { useFlashcardStore } from '@/store/flashcardStore';
import { useLibraryStore } from '@/store/libraryStore';
import { useProgressStore } from '@/store/progressStore';
import { useRewardStore } from '@/store/rewardStore';
import { APP_THEMES, useSettingsStore, type AppThemeName } from '@/store/settingsStore';
import { useTranscriptStore } from '@/store/transcriptStore';
import { sizes, space } from '@/theme/tokens';
import { confirmDestructive } from '@/utils/confirm';

import { SettingChoiceSheet, type SettingChoiceKey } from './SettingChoiceSheet';

const styles = StyleSheet.create({
  content: { gap: space[5], paddingHorizontal: space[4], paddingTop: space[2] },
  groupTitle: { paddingHorizontal: space[4] },
  group: { overflow: 'hidden' },
  learnerName: { flexShrink: 1 },
});

/** Where the text of a row starts, so dividers line up with it and not with the icon. */
const ROW_TEXT_INSET = space[4] + sizes.icon + space[3];
const NAME_MAX_LENGTH = 30;

const THEME_LABELS: Record<AppThemeName, string> = { light: 'Light', dark: 'Dark', system: 'Auto' };
const THEME_OPTIONS = APP_THEMES.map((theme) => ({ key: theme, label: THEME_LABELS[theme] }));

type ProfileMood = Exclude<DunkeyMood, 'cheer'>;

/** What Dunkey says in Kids mode. He never blames a missed day. */
const DUNKEY_LINES: Record<ProfileMood, string> = {
  sleepy: 'I missed you yesterday.',
  happy: 'Mzyan! Nice one today.',
  chill: 'Relax. Just listen.',
};

type SettingsGroupProps = { title: string; children: ReactNode };

/** A titled group of rows on a neutral `surface100` box. */
const SettingsGroup = ({ title, children }: SettingsGroupProps) => {
  return (
    <Box gap={2}>
      <Text variant="label" color="inkMuted" accessibilityRole="header" style={styles.groupTitle}>
        {title}
      </Text>
      <Box bg="surface100" radius="lg" style={styles.group}>
        {children}
      </Box>
    </Box>
  );
};

type SettingsRowProps = {
  icon: LucideIcon;
  title: string;
  value?: string;
  /** Without it the row only shows a value. */
  onPress?: () => void;
  /** A delete: drawn in the danger colour, without a chevron. */
  isDanger?: boolean;
};

const SettingsRow = ({ icon, title, value, onPress, isDanger = false }: SettingsRowProps) => {
  const { touch } = useAudience();
  const color = isDanger ? 'danger' : 'ink';
  const rowStyle = { minHeight: touch + space[2] };
  const accessibilityLabel = value ? `${title}, ${value}` : title;

  const content = (
    <>
      <Icon as={icon} color={color} />
      <Text color={color} flex numberOfLines={1}>
        {title}
      </Text>
      {!!value && (
        <Text variant="label" color="inkMuted" numberOfLines={1}>
          {value}
        </Text>
      )}
      {!!onPress && !isDanger && <Icon as={ChevronRight} size={20} color="inkSubtle" />}
    </>
  );

  if (!onPress) {
    return (
      <Box row align="center" gap={3} px={4} style={rowStyle} accessible accessibilityLabel={accessibilityLabel}>
        {content}
      </Box>
    );
  }
  return (
    <Tap row align="center" gap={3} px={4} pressedBg="surface200" style={rowStyle} onPress={onPress} accessibilityLabel={accessibilityLabel}>
      {content}
    </Tap>
  );
};

/** Profile: Dunkey with the learner's level, then appearance, listening, books and local data. */
export const ProfileScreen = () => {
  const router = useRouter();
  const bottomSpace = useBottomSpace();
  const { isKids } = useAudience();
  const { level, streak } = useRewards();
  const settings = useSettingsStore();
  const bookCount = useLibraryStore((state) => state.order.length);
  const [openChoice, setOpenChoice] = useState<SettingChoiceKey | null>(null);
  const [isNameSheetOpen, setIsNameSheetOpen] = useState(false);
  const [learnerNameDraft, setLearnerNameDraft] = useState('');

  const dunkeyMood = (): ProfileMood => {
    if (streak.isBroken) return 'sleepy';
    if (streak.isActiveToday) return 'happy';
    return 'chill';
  };
  const mood = dunkeyMood();

  const handleOpenNameSheet = (): void => {
    setLearnerNameDraft(settings.learnerName);
    setIsNameSheetOpen(true);
  };
  const handleCloseNameSheet = (): void => setIsNameSheetOpen(false);
  const handleSaveName = (): void => {
    settings.setLearnerName(learnerNameDraft);
    setIsNameSheetOpen(false);
  };

  const handleCloseChoice = (): void => setOpenChoice(null);

  const clearData = async (): Promise<void> => {
    await playerService.stop();
    Object.values(useLibraryStore.getState().books).forEach((book) => {
      audioSourceService.discard(book.audioSource);
      coverService.discard(book.cover);
    });
    useFlashcardStore.getState().clear();
    useRewardStore.getState().clear();
    transcriptService.clear();
    useTranscriptStore.setState({ transcripts: {}, transcriptErrors: {} });
    youtubeService.clearCache();
    useLibraryStore.getState().clear();
    useProgressStore.getState().clear();
    settings.reset();
    await clearNamespace();
  };

  const handleConfirmClear = async (): Promise<void> => {
    const isConfirmed = await confirmDestructive({
      title: 'Delete everything?',
      message: 'Books, audio files, text, flashcards, progress, XP, your streak and settings are removed from this device.',
      confirmLabel: 'Delete',
    });
    if (isConfirmed) await clearData();
  };

  return (
    <Screen safeBottom={false}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.content, { paddingBottom: bottomSpace }]}>
        <Box row align="center" justify="between">
          <Text variant="title" accessibilityRole="header">
            Profile
          </Text>
          <StreakChip />
        </Box>

        <Card gap={4}>
          <Box row align="center" gap={4}>
            <Dunkey mood={mood} />
            <Box flex gap={2}>
              {isKids && <SpeechBubble text={DUNKEY_LINES[mood]} />}
              <Tap
                row
                align="center"
                gap={2}
                hitSlop={space[3]}
                onPress={handleOpenNameSheet}
                accessibilityLabel={settings.learnerName ? `Your name, ${settings.learnerName}` : 'Add your name'}
                accessibilityHint="Opens a field to change it">
                <Text variant="headline" color={settings.learnerName ? 'ink' : 'inkMuted'} numberOfLines={1} style={styles.learnerName}>
                  {settings.learnerName || 'Your name'}
                </Text>
                <Icon as={Pencil} size={16} color="inkSubtle" />
              </Tap>
              <Text variant="label" color="inkMuted">
                Level {level.level} · {level.title}
              </Text>
            </Box>
          </Box>
          <XpBar />
        </Card>

        <SettingsGroup title="Appearance">
          <Box p={4} gap={3}>
            <Box row align="center" gap={3}>
              <Icon as={Palette} />
              <Text flex>Theme</Text>
            </Box>
            <SegmentedControl options={THEME_OPTIONS} value={settings.appTheme} onChange={settings.setAppTheme} onNeutral />
          </Box>
          <Divider inset={ROW_TEXT_INSET} />
          <Box row align="center" gap={3} px={4} py={3}>
            <Icon as={Smile} />
            <Box flex>
              <Text>Kids mode</Text>
              <Text variant="caption" color="inkMuted">
                Bigger buttons, more Dunkey, safe pictures
              </Text>
            </Box>
            <Switch value={settings.kidsMode} onValueChange={settings.setKidsMode} accessibilityLabel="Kids mode. Bigger buttons, more Dunkey, safe pictures" />
          </Box>
        </SettingsGroup>

        <SettingsGroup title="Listening">
          <SettingsRow icon={Gauge} title="Speed" value={`${settings.playbackRate}x`} onPress={() => setOpenChoice('speed')} />
          <Divider inset={ROW_TEXT_INSET} />
          <SettingsRow icon={RotateCcw} title="Skip back" value={`${settings.skipBackSec}s`} onPress={() => setOpenChoice('skip-back')} />
          <Divider inset={ROW_TEXT_INSET} />
          <SettingsRow icon={RotateCw} title="Skip forward" value={`${settings.skipForwardSec}s`} onPress={() => setOpenChoice('skip-forward')} />
        </SettingsGroup>

        <SettingsGroup title="Books & cards">
          <SettingsRow
            icon={LayoutGrid}
            title="Favourite genres"
            value={settings.favoriteGenres.length > 0 ? String(settings.favoriteGenres.length) : 'None'}
            onPress={() => router.push({ pathname: '/onboarding', params: { edit: '1' } })}
          />
          <Divider inset={ROW_TEXT_INSET} />
          <SettingsRow icon={Globe} title="Translate cards to" value={languageName(settings.translateTo)} onPress={() => setOpenChoice('translate')} />
          <Divider inset={ROW_TEXT_INSET} />
          <SettingsRow
            icon={AlignLeft}
            title="Speech-to-text model"
            value={settings.whisperModel === 'tiny' ? 'Fast' : 'Accurate'}
            onPress={() => setOpenChoice('whisper')}
          />
        </SettingsGroup>

        <SettingsGroup title="This device">
          <SettingsRow icon={Bookmark} title="Books" value={String(bookCount)} />
          <Divider inset={ROW_TEXT_INSET} />
          <SettingsRow icon={Trash2} title="Delete all data" isDanger onPress={() => void handleConfirmClear()} />
        </SettingsGroup>

        <Text variant="caption" color="inkSubtle" align="center">
          Dunkey {Constants.expoConfig?.version ?? ''}
        </Text>
      </ScrollView>

      <Sheet isOpen={isNameSheetOpen} onClose={handleCloseNameSheet}>
        <Box px={4} pt={1} pb={4} gap={4}>
          <Text variant="title" accessibilityRole="header">
            Your name
          </Text>
          <TextField
            value={learnerNameDraft}
            onChangeText={setLearnerNameDraft}
            placeholder="First name"
            accessibilityLabel="Your name"
            autoFocus
            autoCapitalize="words"
            autoCorrect={false}
            maxLength={NAME_MAX_LENGTH}
            returnKeyType="done"
            onSubmitEditing={handleSaveName}
          />
          <Button variant="primary" full label="Save" onPress={handleSaveName} />
        </Box>
      </Sheet>

      <Sheet isOpen={openChoice !== null} onClose={handleCloseChoice}>
        {!!openChoice && <SettingChoiceSheet choiceKey={openChoice} onClose={handleCloseChoice} />}
      </Sheet>
    </Screen>
  );
};
