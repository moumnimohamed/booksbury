import { useLocalSearchParams } from 'expo-router';
import type { LucideIcon } from 'lucide-react-native';
import { ArrowLeft, Link, MonitorPlay, Music, X } from 'lucide-react-native';
import { useState } from 'react';

import { Box } from '@/components/ui/box';
import { Button, ButtonIcon, ButtonText } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Divider } from '@/components/ui/divider';
import { Heading } from '@/components/ui/heading';
import { HStack } from '@/components/ui/hstack';
import { Icon } from '@/components/ui/icon';
import { Input, InputField, InputIcon, InputSlot } from '@/components/ui/input';
import { Pressable } from '@/components/ui/pressable';
import { Progress, ProgressFilledTrack } from '@/components/ui/progress';
import { SafeAreaView } from '@/components/ui/safe-area-view';
import { ScrollView } from '@/components/ui/scroll-view';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { useBook } from '@/hooks/useLibrary';
import { audioSourceService, supportsLocalFiles } from '@/services/audio/audioSourceService';
import { playerService } from '@/services/audio/playerService';
import { useAudioDownloadStore } from '@/store/audioDownloadStore';
import { useLibraryStore } from '@/store/libraryStore';
import type { AudioSource } from '@/types/audiobook';

import { useGoBack } from './useGoBack';

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : 'The audio could not be attached.');

const megabytes = (bytes: number): string => `${Math.round(bytes / (1024 * 1024))} MB`;

/** Where the audio of a book comes from: a YouTube download, a file or a direct link. */
export function AudioScreen() {
  const goBack = useGoBack();
  const { id } = useLocalSearchParams<{ id: string }>();
  const book = useBook(id);
  const setAudioSource = useLibraryStore((state) => state.setAudioSource);
  const download = useAudioDownloadStore((state) => state.active[id]);
  const downloadError = useAudioDownloadStore((state) => state.errors[id]);
  const startDownload = useAudioDownloadStore((state) => state.start);
  const cancelDownload = useAudioDownloadStore((state) => state.cancel);
  const [link, setLink] = useState(book?.audioSource?.kind === 'remote' ? book.audioSource.url : '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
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
    setError(null);
    setBusy(true);
    try {
      const source = await audioSourceService.pickFile(book.id);
      if (source) await attach(source);
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  };

  const applyLink = async (): Promise<void> => {
    setError(null);
    try {
      await attach(audioSourceService.fromUrl(link));
    } catch (caught) {
      setError(messageOf(caught));
    }
  };

  const actions: { icon: LucideIcon; title: string; onPress: () => void; disabled?: boolean }[] = [
    ...(supportsLocalFiles && book.videoId && !download
      ? [{ icon: MonitorPlay, title: book.audioSource ? 'Download again from YouTube' : 'Download from YouTube', onPress: () => void startDownload(book.id) }]
      : []),
    ...(supportsLocalFiles ? [{ icon: Music, title: busy ? 'Opening…' : 'Choose a file', disabled: busy || !!download, onPress: () => void chooseFile() }] : []),
    ...(book.audioSource ? [{ icon: X, title: 'Remove audio', onPress: () => void attach(null) }] : []),
  ];

  return (
    <SafeAreaView className="flex-1 bg-background">
      <HStack className="items-center gap-3 px-4 pb-6 pt-2">
        <Button size="icon" className="h-12 w-12 rounded-full" onPress={goBack} accessibilityLabel="Back">
          <ButtonIcon as={ArrowLeft} className="h-6 w-6" />
        </Button>
        <Text className="flex-1 text-center font-label" accessibilityRole="header">
          Audio
        </Text>
        <Box className="w-12" />
      </HStack>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="gap-6 px-4 pb-6">
        <Heading size="lg" className="text-center font-heading font-normal">
          {book.audioSource ? audioSourceService.describe(book.audioSource) : 'No audio yet'}
        </Heading>

        {download ? (
          <VStack className="gap-2">
            <Progress value={download.totalBytes > 0 ? (download.receivedBytes / download.totalBytes) * 100 : 0} className="h-1 bg-border">
              <ProgressFilledTrack className="bg-brand" />
            </Progress>
            <Text size="sm" className="text-center text-muted-foreground">
              {download.totalBytes > 0 ? `${megabytes(download.receivedBytes)} of ${megabytes(download.totalBytes)}` : 'Finding the audio'}
            </Text>
            <Button variant="ghost" className="rounded-full" onPress={() => cancelDownload(book.id)}>
              <ButtonText>Cancel download</ButtonText>
            </Button>
          </VStack>
        ) : null}

        {downloadError ? (
          <Text size="sm" className="text-center text-destructive">
            {downloadError}
          </Text>
        ) : null}

        {actions.length > 0 ? (
          <Card className="rounded-2xl bg-secondary p-0">
            {actions.map((action, index) => (
              <Pressable key={action.title} onPress={action.onPress} disabled={action.disabled} className="data-[active=true]:opacity-60 data-[disabled=true]:opacity-40">
                {index > 0 ? <Divider className="ml-12 bg-border" /> : null}
                <Box className="min-h-14 flex-row items-center gap-3 px-4">
                  <Icon as={action.icon} size="lg" />
                  <Text className="flex-1">{action.title}</Text>
                </Box>
              </Pressable>
            ))}
          </Card>
        ) : null}

        <VStack className="gap-3">
          <Input className="h-12 rounded-full border-0 bg-secondary px-2" isInvalid={!!error}>
            <InputSlot className="pl-2">
              <InputIcon as={Link} />
            </InputSlot>
            <InputField
              value={link}
              onChangeText={(value) => {
                setLink(value);
                setError(null);
              }}
              placeholder="Direct audio link (.mp3, .m4a)"
              accessibilityLabel="Direct audio link"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
            />
          </Input>
          {error ? (
            <Text size="sm" className="px-4 text-destructive">
              {error}
            </Text>
          ) : null}
          <Button variant="secondary" className="h-12 rounded-full" isDisabled={link.trim().length === 0} onPress={() => void applyLink()}>
            <ButtonText>Use this link</ButtonText>
          </Button>
        </VStack>

        <Text size="sm" className="text-center text-muted-foreground">
          Only download what you have the right to keep.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}
