import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Screen } from '@/components/ui/Screen';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useGoBack } from '@/hooks/useGoBack';
import { useBook } from '@/hooks/useLibrary';
import { useLibraryStore } from '@/store/libraryStore';
import { space } from '@/theme/tokens';
import { parseChapters } from '@/utils/chapterParser';

const FIELD_HEIGHT = 256;

const styles = StyleSheet.create({
  content: { gap: space[4], paddingHorizontal: space[4], paddingTop: space[2], paddingBottom: space[5] },
});

/** Rebuilds the chapter list from a description with timestamps. */
export const EditChaptersScreen = () => {
  const goBack = useGoBack();
  const { id } = useLocalSearchParams<{ id: string }>();
  const book = useBook(id);
  const setChapters = useLibraryStore((state) => state.setChapters);
  const [chaptersText, setChaptersText] = useState(book?.description ?? '');
  if (!book) return null;

  const found = parseChapters(chaptersText, book.durationSec);

  const handleSave = async (): Promise<void> => {
    await setChapters(book.id, chaptersText, found);
    goBack();
  };

  return (
    <Screen header={<ScreenHeader title="Edit chapters" leading="back" />}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        <TextField
          multiline
          minHeight={FIELD_HEIGHT}
          value={chaptersText}
          onChangeText={setChaptersText}
          placeholder={'00:00 Introduction\n05:32 Chapter 1\n18:45 Chapter 2'}
          accessibilityLabel="Description with timestamps"
          autoCapitalize="none"
          autoCorrect={false}
        />
        <Text variant="label" color="inkMuted" align="center">
          {found.length > 1 ? `${found.length} chapters found` : 'Add one timestamp per line'}
        </Text>
        <Button variant="primary" label="Save chapters" full onPress={() => void handleSave()} />
      </ScrollView>
    </Screen>
  );
};
