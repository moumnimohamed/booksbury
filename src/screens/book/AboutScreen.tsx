import { useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Box } from '@/components/ui/Box';
import { Divider } from '@/components/ui/Divider';
import { Screen } from '@/components/ui/Screen';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Text } from '@/components/ui/Text';
import { useBook, useBookProgress } from '@/hooks/useLibrary';
import { space } from '@/theme/tokens';
import { chapterCountLabel, formatDate, progressPercent } from '@/utils/bookFormat';
import { formatDuration } from '@/utils/time';

const styles = StyleSheet.create({
  content: { gap: space[5], paddingHorizontal: space[4], paddingTop: space[2], paddingBottom: space[6] },
});

/** The description of the book and a few facts about it. */
export const AboutScreen = () => {
  const { id } = useLocalSearchParams<{ id: string }>();
  const book = useBook(id);
  const progress = useBookProgress(id);
  if (!book) return null;

  const facts = [
    { label: 'Length', value: book.durationSec > 0 ? formatDuration(book.durationSec) : 'Unknown' },
    { label: 'Chapters', value: chapterCountLabel(book) },
    { label: 'Listened', value: `${progressPercent(progress)}%` },
    { label: 'Published', value: formatDate(book.publishedAt) },
    { label: 'Added', value: formatDate(book.addedAt) },
  ];

  return (
    <Screen header={<ScreenHeader title="About" leading="back" />}>
      <ScrollView contentContainerStyle={styles.content}>
        <Box gap={1}>
          <Text variant="title">{book.title}</Text>
          <Text color="inkMuted">{book.author}</Text>
        </Box>
        <Box bg="surface100" radius="lg">
          {facts.map((fact, index) => (
            <View key={fact.label}>
              {index > 0 && <Divider inset={space[4]} />}
              <Box row justify="between" gap={4} px={4} py={3}>
                <Text color="inkMuted">{fact.label}</Text>
                <Text flex align="right" numberOfLines={2}>
                  {fact.value}
                </Text>
              </Box>
            </View>
          ))}
        </Box>
        {book.description.trim().length > 0 && (
          <Text color="inkMuted" selectable>
            {book.description}
          </Text>
        )}
      </ScrollView>
    </Screen>
  );
};
