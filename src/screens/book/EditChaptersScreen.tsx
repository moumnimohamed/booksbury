import { useLocalSearchParams } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { useState } from 'react';

import { Box } from '@/components/ui/box';
import { Button, ButtonIcon, ButtonText } from '@/components/ui/button';
import { HStack } from '@/components/ui/hstack';
import { SafeAreaView } from '@/components/ui/safe-area-view';
import { ScrollView } from '@/components/ui/scroll-view';
import { Text } from '@/components/ui/text';
import { Textarea, TextareaInput } from '@/components/ui/textarea';
import { useBook } from '@/hooks/useLibrary';
import { useLibraryStore } from '@/store/libraryStore';
import { parseChapters } from '@/utils/chapterParser';

import { useGoBack } from './useGoBack';

/** Rebuilds the chapter list from a description with timestamps. */
export function EditChaptersScreen() {
  const goBack = useGoBack();
  const { id } = useLocalSearchParams<{ id: string }>();
  const book = useBook(id);
  const setChapters = useLibraryStore((state) => state.setChapters);
  const [text, setText] = useState(book?.description ?? '');
  if (!book) return null;

  const found = parseChapters(text, book.durationSec);

  const save = async (): Promise<void> => {
    await setChapters(book.id, text, found);
    goBack();
  };

  return (
    <SafeAreaView className="flex-1 bg-background">
      <HStack className="items-center gap-3 px-4 pb-6 pt-2">
        <Button size="icon" className="h-12 w-12 rounded-full" onPress={goBack} accessibilityLabel="Back">
          <ButtonIcon as={ArrowLeft} className="h-6 w-6" />
        </Button>
        <Text className="flex-1 text-center font-label" accessibilityRole="header">
          Chapters
        </Text>
        <Box className="w-12" />
      </HStack>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="gap-4 px-4 pb-6">
        <Textarea className="h-64 rounded-2xl border-0 bg-secondary">
          <TextareaInput
            value={text}
            onChangeText={setText}
            placeholder={'00:00 Introduction\n05:32 Chapter 1\n18:45 Chapter 2'}
            accessibilityLabel="Description with timestamps"
            autoCapitalize="none"
            autoCorrect={false}
          />
        </Textarea>
        <Text size="sm" className="text-center text-muted-foreground">
          {found.length > 1 ? `${found.length} chapters found` : 'Add one timestamp per line'}
        </Text>
        <Button size="lg" className="h-12 rounded-full" onPress={() => void save()}>
          <ButtonText>Save chapters</ButtonText>
        </Button>
      </ScrollView>
    </SafeAreaView>
  );
}
