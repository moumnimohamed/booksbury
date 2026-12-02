import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import type { LucideIcon } from 'lucide-react-native';
import { AlignLeft, Bookmark, ChevronRight, Gauge, Globe, LayoutGrid, Palette, RotateCcw, RotateCw, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform } from 'react-native';

import {
  Actionsheet,
  ActionsheetBackdrop,
  ActionsheetContent,
  ActionsheetDragIndicator,
  ActionsheetDragIndicatorWrapper,
} from '@/components/ui/actionsheet';
import { Box } from '@/components/ui/box';
import { Card } from '@/components/ui/card';
import { Divider } from '@/components/ui/divider';
import { Heading } from '@/components/ui/heading';
import { Icon } from '@/components/ui/icon';
import { Pressable } from '@/components/ui/pressable';
import { SafeAreaView } from '@/components/ui/safe-area-view';
import { ScrollView } from '@/components/ui/scroll-view';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { useBottomSpace } from '@/hooks/useBottomSpace';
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
import { useSettingsStore } from '@/store/settingsStore';
import { useTranscriptStore } from '@/store/transcriptStore';
import { confirmDestructive } from '@/utils/confirm';

import { SettingChoiceSheet, type SettingChoiceKey } from './SettingChoiceSheet';

type Row = { icon: LucideIcon; title: string; value?: string; onPress?: () => void; danger?: boolean };

/** A titled group of rows in a beige card, built from gluestack parts. */
function group(title: string, items: Row[]) {
  return (
    <VStack className="gap-2">
      <Text size="sm" className="px-4 text-muted-foreground">
        {title}
      </Text>
      <Card className="rounded-2xl bg-secondary p-0">
        {items.map((item, index) => (
          <Pressable
            key={item.title}
            onPress={item.onPress}
            disabled={!item.onPress}
            accessibilityLabel={item.value ? `${item.title}, ${item.value}` : item.title}
            className="data-[active=true]:opacity-60">
            {index > 0 ? <Divider className="ml-12 bg-border" /> : null}
            <Box className="min-h-14 flex-row items-center gap-3 px-4">
              <Icon as={item.icon} size="lg" className={item.danger ? 'text-destructive' : 'text-foreground'} />
              <Text className={`flex-1 ${item.danger ? 'text-destructive' : ''}`} numberOfLines={1}>
                {item.title}
              </Text>
              {item.value ? (
                <Text size="sm" className="text-muted-foreground" numberOfLines={1}>
                  {item.value}
                </Text>
              ) : null}
              {item.onPress && !item.danger ? <Icon as={ChevronRight} size="lg" className="text-muted-foreground" /> : null}
            </Box>
          </Pressable>
        ))}
      </Card>
    </VStack>
  );
}

/** Profile (Figma tab 4): appearance, listening, books and local data. */
export function ProfileScreen() {
  const router = useRouter();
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

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-background">
      <Heading size="2xl" className="px-4 pb-6 pt-2 font-heading font-normal">
        Profile
      </Heading>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerClassName="gap-6 px-4" contentContainerStyle={{ paddingBottom: bottomSpace }}>
        {group('Appearance', [
          { icon: Palette, title: 'Theme', value: { system: 'System', white: 'White', dark: 'Dark' }[settings.appTheme], onPress: () => setChoice('theme') },
        ])}
        {group('Listening', [
          { icon: Gauge, title: 'Speed', value: `${settings.playbackRate}x`, onPress: () => setChoice('speed') },
          { icon: RotateCcw, title: 'Skip back', value: `${settings.skipBackSec}s`, onPress: () => setChoice('skip-back') },
          { icon: RotateCw, title: 'Skip forward', value: `${settings.skipForwardSec}s`, onPress: () => setChoice('skip-forward') },
        ])}
        {group('Books', [
          {
            icon: LayoutGrid,
            title: 'Favourite genres',
            value: settings.favoriteGenres.length > 0 ? String(settings.favoriteGenres.length) : 'None',
            onPress: () => router.push({ pathname: '/onboarding', params: { edit: '1' } }),
          },
          { icon: Globe, title: 'Translate flashcards to', value: languageName(settings.translateTo), onPress: () => setChoice('translate') },
          { icon: AlignLeft, title: 'Speech-to-text', value: settings.whisperModel === 'tiny' ? 'Fast' : 'Accurate', onPress: () => setChoice('whisper') },
        ])}
        {group('This device', [
          { icon: Bookmark, title: 'Books', value: String(bookCount) },
          { icon: Trash2, title: 'Delete all data', danger: true, onPress: () => void confirmClear() },
        ])}
        <Text size="sm" className="text-center text-muted-foreground">
          Booksbury {Constants.expoConfig?.version ?? ''}
        </Text>
      </ScrollView>

      <Actionsheet isOpen={choice !== null} onClose={() => setChoice(null)}>
        <ActionsheetBackdrop />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="w-full">
          <ActionsheetContent className="items-stretch px-0 pt-2">
            <ActionsheetDragIndicatorWrapper>
              <ActionsheetDragIndicator />
            </ActionsheetDragIndicatorWrapper>
            {choice ? <SettingChoiceSheet choiceKey={choice} onClose={() => setChoice(null)} /> : null}
          </ActionsheetContent>
        </KeyboardAvoidingView>
      </Actionsheet>
    </SafeAreaView>
  );
}
