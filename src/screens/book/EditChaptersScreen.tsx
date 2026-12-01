import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { RoundIconButton } from '@/components/ui/RoundIconButton';
import { Screen } from '@/components/ui/Screen';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { TextField } from '@/components/ui/TextField';
import { useBook } from '@/hooks/useLibrary';
import { useLibraryStore } from '@/store/libraryStore';
import { useTheme } from '@/theme';
import { parseChapters } from '@/utils/chapterParser';

import { useGoBack } from './useGoBack';

/** Rebuilds the chapter list from a description with timestamps. */
export function EditChaptersScreen() {
  const goBack = useGoBack();
  const { spacing } = useTheme();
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
    <Screen bottomInset>
      <ScreenHeader title="Chapters" left={<RoundIconButton icon="arrow-left" label="Back" onPress={goBack} />} />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: spacing.screen, paddingBottom: spacing.xl, gap: spacing.lg }}>
        <TextField
          value={text}
          onChangeText={setText}
          lines={10}
          placeholder={'00:00 Introduction\n05:32 Chapter 1\n18:45 Chapter 2'}
          accessibilityLabel="Description with timestamps"
          autoCapitalize="none"
          autoCorrect={false}
        />
        <AppText variant="caption" color="textSecondary" align="center">
          {found.length > 1 ? `${found.length} chapters found` : 'Add one timestamp per line'}
        </AppText>
        <Button label="Save chapters" onPress={() => void save()} />
      </ScrollView>
    </Screen>
  );
}
