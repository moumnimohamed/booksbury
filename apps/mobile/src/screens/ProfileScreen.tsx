import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import type { ParseKeys } from 'i18next';
import type { LucideIcon } from 'lucide-react-native';
import AlignLeft from 'lucide-react-native/icons/align-left';
import Award from 'lucide-react-native/icons/award';
import Bell from 'lucide-react-native/icons/bell';
import Bookmark from 'lucide-react-native/icons/bookmark';
import ChartColumn from 'lucide-react-native/icons/chart-column';
import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import Gauge from 'lucide-react-native/icons/gauge';
import Globe from 'lucide-react-native/icons/globe';
import Languages from 'lucide-react-native/icons/languages';
import LayoutGrid from 'lucide-react-native/icons/layout-grid';
import ListOrdered from 'lucide-react-native/icons/list-ordered';
import LogIn from 'lucide-react-native/icons/log-in';
import LogOut from 'lucide-react-native/icons/log-out';
import Palette from 'lucide-react-native/icons/palette';
import Pencil from 'lucide-react-native/icons/pencil';
import Plug from 'lucide-react-native/icons/plug';
import RotateCcw from 'lucide-react-native/icons/rotate-ccw';
import RotateCw from 'lucide-react-native/icons/rotate-cw';
import Smile from 'lucide-react-native/icons/smile';
import Trash2 from 'lucide-react-native/icons/trash-2';
import UserCog from 'lucide-react-native/icons/user-cog';
import UserRound from 'lucide-react-native/icons/user-round';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet } from 'react-native';
import { toast } from 'sonner-native';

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
import { genreKeysIn } from '@/constants/categories';
import { useAudience } from '@/hooks/useAudience';
import { useBottomSpace } from '@/hooks/useBottomSpace';
import { useLearnerName } from '@/hooks/useLearnerName';
import { useRewards } from '@/hooks/useRewards';
import { IMAGE_PROVIDERS } from '@/services/cover/imageProviders';
import { signOut } from '@/services/appwrite/authService';
import { clearLocalData } from '@/services/storage/localData';
import { languageName } from '@/services/translation/translationService';
import { useAuthStore } from '@/store/authStore';
import { useFlashcardStore } from '@/store/flashcardStore';
import { useLearningStore } from '@/store/learningStore';
import { useLibraryStore } from '@/store/libraryStore';
import { APP_THEMES, useSettingsStore, type AppThemeName } from '@/store/settingsStore';
import { sizes, space } from '@/theme/tokens';
import { LANGUAGE_MARKS } from '@/utils/appLanguage';
import { confirmDestructive } from '@/utils/confirm';
import { errorMessage } from '@/utils/errors';
import { orderByIds } from '@/utils/imageProviderChain';
import { reminderLabel } from '@/utils/reminder';

import { ConnectAiForm } from './ConnectAiForm';
import { ConnectAiList } from './ConnectAiList';
import { ImageProviderOrderSheet } from './ImageProviderOrderSheet';
import { ReminderSheet } from './ReminderSheet';
import { SettingChoiceSheet, type SettingChoiceKey } from './SettingChoiceSheet';

const styles = StyleSheet.create({
  content: { gap: space[5], paddingHorizontal: space[4], paddingTop: space[2] },
  groupTitle: { paddingHorizontal: space[4] },
  group: { overflow: 'hidden' },
  learnerName: { flexShrink: 1 },
  sheetContent: { flexShrink: 1 },
});

/** Where the text of a row starts, so dividers line up with it and not with the icon. */
const ROW_TEXT_INSET = space[4] + sizes.icon + space[3];
const NAME_MAX_LENGTH = 30;

const THEME_LABELS = { light: 'profile.themeLight', dark: 'profile.themeDark', system: 'profile.themeAuto' } as const satisfies Record<AppThemeName, ParseKeys>;

type ProfileMood = Extract<DunkeyMood, 'sleepy' | 'happy' | 'neutral'>;

/** What Dunkey says in Kids mode. He never blames a missed day. The happy line also exists with the learner's name. */
const DUNKEY_LINES = {
  sleepy: 'profile.dunkeySleepy',
  happy: 'profile.dunkeyHappy',
  neutral: 'profile.dunkeyChill',
} as const satisfies Record<ProfileMood, ParseKeys>;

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

/** Profile: Dunkey with the learner's level, then appearance, listening, books, pictures and local data. */
export const ProfileScreen = () => {
  const { t } = useTranslation();
  const router = useRouter();
  const bottomSpace = useBottomSpace();
  const { isKids } = useAudience();
  const { level, streak } = useRewards();
  const settings = useSettingsStore();
  // Only the favourite genres that exist in the app language have a shelf.
  const favoriteGenreCount = genreKeysIn(settings.favoriteGenres, settings.language).length;
  const bookCount = useLibraryStore((state) => state.order.length);
  const user = useAuthStore((state) => state.user);
  const learnerName = useLearnerName();
  const openSignInSheet = useAuthStore((state) => state.openSignInSheet);
  const [openChoice, setOpenChoice] = useState<SettingChoiceKey | null>(null);
  const [isNameSheetOpen, setIsNameSheetOpen] = useState(false);
  const [learnerNameDraft, setLearnerNameDraft] = useState('');
  const [isOrderSheetOpen, setIsOrderSheetOpen] = useState(false);
  const [isReminderSheetOpen, setIsReminderSheetOpen] = useState(false);
  const reminder = useLearningStore((state) => state.reminder);
  const [isConnectSheetOpen, setIsConnectSheetOpen] = useState(false);
  const [connectingAiId, setConnectingAiId] = useState<string | null>(null);
  const firstImageProvider = orderByIds(IMAGE_PROVIDERS, settings.imageProviderOrder)[0];

  const dunkeyMood = (): ProfileMood => {
    if (streak.isBroken) return 'sleepy';
    if (streak.isActiveToday) return 'happy';
    return 'neutral';
  };
  const mood = dunkeyMood();
  const dunkeyLine = mood === 'happy' && learnerName ? t('profile.dunkeyHappyNamed', { name: learnerName }) : t(DUNKEY_LINES[mood]);
  const themeOptions = APP_THEMES.map((theme) => ({ key: theme, label: t(THEME_LABELS[theme]) }));
  const kidsModeDetail = t('profile.kidsModeDetail');

  const handleOpenNameSheet = (): void => {
    setLearnerNameDraft(settings.learnerName || (learnerName ?? ''));
    setIsNameSheetOpen(true);
  };
  const handleCloseNameSheet = (): void => setIsNameSheetOpen(false);
  const handleSaveName = (): void => {
    settings.setLearnerName(learnerNameDraft);
    setIsNameSheetOpen(false);
  };

  const handleCloseChoice = (): void => setOpenChoice(null);

  const handleOpenConnectSheet = (): void => {
    setConnectingAiId(null);
    setIsConnectSheetOpen(true);
  };
  const handleCloseConnectSheet = (): void => setIsConnectSheetOpen(false);
  const handleBackToAiList = (): void => setConnectingAiId(null);

  const handleConfirmSignOut = async (): Promise<void> => {
    const isConfirmed = await confirmDestructive({
      title: t('profile.signOutConfirmTitle'),
      message: t('profile.signOutConfirmMessage'),
      confirmLabel: t('profile.signOut'),
    });
    if (!isConfirmed) return;
    try {
      // Swipes still waiting are sent while the session is open.
      await useLearningStore.getState().flush();
      await signOut();
      // The cards and their progress belong to the account: the next person on this phone starts empty.
      useFlashcardStore.getState().clear();
      useLearningStore.getState().clear();
    } catch (error) {
      toast.error(t('profile.signOutFailed'), { description: errorMessage(error, t('account.tryAgain')) });
    }
  };

  const handleConfirmClear = async (): Promise<void> => {
    const isConfirmed = await confirmDestructive({
      title: t('profile.deleteLocalConfirmTitle'),
      message: t('profile.deleteLocalConfirmMessage'),
      confirmLabel: t('common.delete'),
    });
    if (isConfirmed) await clearLocalData();
  };

  return (
    <Screen safeBottom={false}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.content, { paddingBottom: bottomSpace }]}>
        <Box row align="center" justify="between">
          <Text variant="title" accessibilityRole="header">
            {t('profile.title')}
          </Text>
          <StreakChip />
        </Box>

        <Card gap={4}>
          <Box row align="center" gap={4}>
            <Dunkey mood={mood} />
            <Box flex gap={2}>
              {isKids && <SpeechBubble text={dunkeyLine} />}
              <Tap
                row
                align="center"
                gap={2}
                hitSlop={space[3]}
                onPress={handleOpenNameSheet}
                accessibilityLabel={learnerName ? t('profile.yourNameIs', { name: learnerName }) : t('profile.addYourName')}
                accessibilityHint={t('profile.nameHint')}>
                <Text variant="headline" color={learnerName ? 'ink' : 'inkMuted'} numberOfLines={1} style={styles.learnerName}>
                  {learnerName ?? t('profile.yourName')}
                </Text>
                <Icon as={Pencil} size={16} color="inkSubtle" />
              </Tap>
              <Text variant="label" color="inkMuted">
                {t('profile.levelLine', { level: level.level, title: t(level.titleKey) })}
              </Text>
            </Box>
          </Box>
          <XpBar />
        </Card>

        <SettingsGroup title={t('profile.groupAccount')}>
          {user ? (
            <>
              <SettingsRow icon={UserRound} title={user.name ?? t('profile.yourAccount')} value={user.email ?? undefined} />
              <Divider inset={ROW_TEXT_INSET} />
              <SettingsRow icon={LogOut} title={t('profile.signOut')} onPress={() => void handleConfirmSignOut()} />
            </>
          ) : (
            <SettingsRow
              icon={LogIn}
              title={t('profile.logInOrCreate')}
              value={t('profile.savesYourCards')}
              onPress={() => openSignInSheet(t('auth.reasonSaveCards'))}
            />
          )}
        </SettingsGroup>

        <SettingsGroup title={t('profile.groupAppearance')}>
          <Box p={4} gap={3}>
            <Box row align="center" gap={3}>
              <Icon as={Palette} />
              <Text flex>{t('profile.theme')}</Text>
            </Box>
            <SegmentedControl options={themeOptions} value={settings.appTheme} onChange={settings.setAppTheme} onNeutral />
          </Box>
          <Divider inset={ROW_TEXT_INSET} />
          <Box row align="center" gap={3} px={4} py={3}>
            <Icon as={Smile} />
            <Box flex>
              <Text>{t('profile.kidsMode')}</Text>
              <Text variant="caption" color="inkMuted">
                {kidsModeDetail}
              </Text>
            </Box>
            <Switch value={settings.kidsMode} onValueChange={settings.setKidsMode} accessibilityLabel={`${t('profile.kidsMode')}. ${kidsModeDetail}`} />
          </Box>
        </SettingsGroup>

        <SettingsGroup title={t('profile.groupListening')}>
          <SettingsRow
            icon={Gauge}
            title={t('profile.speed')}
            value={t('profile.speedValue', { rate: settings.playbackRate })}
            onPress={() => setOpenChoice('speed')}
          />
          <Divider inset={ROW_TEXT_INSET} />
          <SettingsRow
            icon={RotateCcw}
            title={t('profile.skipBack')}
            value={t('profile.secondsShort', { seconds: settings.skipBackSec })}
            onPress={() => setOpenChoice('skip-back')}
          />
          <Divider inset={ROW_TEXT_INSET} />
          <SettingsRow
            icon={RotateCw}
            title={t('profile.skipForward')}
            value={t('profile.secondsShort', { seconds: settings.skipForwardSec })}
            onPress={() => setOpenChoice('skip-forward')}
          />
        </SettingsGroup>

        <SettingsGroup title={t('profile.groupBooks')}>
          <SettingsRow
            icon={LayoutGrid}
            title={t('profile.favouriteGenres')}
            value={favoriteGenreCount > 0 ? String(favoriteGenreCount) : t('common.none')}
            onPress={() => router.push({ pathname: '/onboarding', params: { edit: '1' } })}
          />
          <Divider inset={ROW_TEXT_INSET} />
          <SettingsRow
            icon={Languages}
            title={t('language.setting')}
            value={LANGUAGE_MARKS[settings.language].name}
            onPress={() => setOpenChoice('language')}
          />
          <Divider inset={ROW_TEXT_INSET} />
          <SettingsRow icon={Globe} title={t('profile.translateTo')} value={languageName(settings.translateTo)} onPress={() => setOpenChoice('translate')} />
          <Divider inset={ROW_TEXT_INSET} />
          <SettingsRow
            icon={AlignLeft}
            title={t('profile.whisperModel')}
            value={t(settings.whisperModel === 'tiny' ? 'profile.whisperFast' : 'profile.whisperAccurate')}
            onPress={() => setOpenChoice('whisper')}
          />
        </SettingsGroup>

        <SettingsGroup title={t('profile.groupLearning')}>
          <SettingsRow icon={ChartColumn} title={t('profile.progress')} onPress={() => router.push('/stats')} />
          <Divider inset={ROW_TEXT_INSET} />
          <SettingsRow icon={Award} title={t('profile.wordsGained')} onPress={() => router.push('/words-gained')} />
          <Divider inset={ROW_TEXT_INSET} />
          <SettingsRow
            icon={Bell}
            title={t('profile.weeklyReminder')}
            value={reminder.isEnabled ? reminderLabel(reminder.weekday, reminder.time, settings.language) : t('profile.reminderOff')}
            onPress={() => setIsReminderSheetOpen(true)}
          />
        </SettingsGroup>

        <SettingsGroup title={t('profile.groupPictures')}>
          <SettingsRow
            icon={ListOrdered}
            title={t('profile.aiOrder')}
            value={firstImageProvider ? t('profile.aiFirst', { name: firstImageProvider.name }) : undefined}
            onPress={() => setIsOrderSheetOpen(true)}
          />
          <Divider inset={ROW_TEXT_INSET} />
          <SettingsRow
            icon={Plug}
            title={t('profile.connectAi')}
            value={settings.connectedAiIds.length > 0 ? t('profile.aiConnected', { count: settings.connectedAiIds.length }) : t('profile.noAi')}
            onPress={handleOpenConnectSheet}
          />
        </SettingsGroup>

        <SettingsGroup title={t('profile.groupDevice')}>
          <SettingsRow icon={Bookmark} title={t('profile.books')} value={String(bookCount)} />
        </SettingsGroup>

        <SettingsGroup title={t('profile.groupManage')}>
          {user ? (
            <SettingsRow icon={UserCog} title={t('profile.manageAccount')} onPress={() => router.push('/account')} />
          ) : (
            <SettingsRow icon={Trash2} title={t('profile.deleteLocalData')} isDanger onPress={() => void handleConfirmClear()} />
          )}
        </SettingsGroup>

        <Text variant="caption" color="inkSubtle" align="center">
          Dunkey {Constants.expoConfig?.version ?? ''}
        </Text>
      </ScrollView>

      <Sheet isOpen={isNameSheetOpen} onClose={handleCloseNameSheet}>
        <Box px={4} pt={1} pb={4} gap={4}>
          <Text variant="title" accessibilityRole="header">
            {t('profile.yourName')}
          </Text>
          <TextField
            value={learnerNameDraft}
            onChangeText={setLearnerNameDraft}
            placeholder={t('profile.firstName')}
            accessibilityLabel={t('profile.yourName')}
            autoFocus
            autoCapitalize="words"
            autoCorrect={false}
            maxLength={NAME_MAX_LENGTH}
            returnKeyType="done"
            onSubmitEditing={handleSaveName}
          />
          <Button variant="primary" full label={t('common.save')} onPress={handleSaveName} />
        </Box>
      </Sheet>

      {/* Mounted only while open, so it starts from the saved reminder each time. */}
      {isReminderSheetOpen && <ReminderSheet isOpen onClose={() => setIsReminderSheetOpen(false)} />}

      <Sheet isOpen={isOrderSheetOpen} onClose={() => setIsOrderSheetOpen(false)}>
        <ImageProviderOrderSheet />
      </Sheet>

      <Sheet isOpen={isConnectSheetOpen} onClose={handleCloseConnectSheet}>
        {connectingAiId ? (
          <Box style={styles.sheetContent}>
            <Box row px={4} pb={2}>
              <Button variant="ghost" size="sm" icon={ChevronLeft} label={t('profile.allAis')} onPress={handleBackToAiList} />
            </Box>
            <ConnectAiForm key={connectingAiId} aiId={connectingAiId} onDone={handleBackToAiList} />
          </Box>
        ) : (
          <ConnectAiList title={t('profile.connectAi')} onSelect={setConnectingAiId} />
        )}
      </Sheet>

      <Sheet isOpen={openChoice !== null} onClose={handleCloseChoice}>
        {!!openChoice && <SettingChoiceSheet choiceKey={openChoice} onClose={handleCloseChoice} />}
      </Sheet>
    </Screen>
  );
};
