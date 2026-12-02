import { useLocalSearchParams } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';

import { Box } from '@/components/ui/box';
import { Button, ButtonIcon } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Divider } from '@/components/ui/divider';
import { Heading } from '@/components/ui/heading';
import { HStack } from '@/components/ui/hstack';
import { SafeAreaView } from '@/components/ui/safe-area-view';
import { ScrollView } from '@/components/ui/scroll-view';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { useBook, useBookProgress } from '@/hooks/useLibrary';
import { chapterCountLabel, formatDate, progressPercent } from '@/utils/bookFormat';
import { formatDuration } from '@/utils/time';

import { useGoBack } from './useGoBack';

/** The description of the book and a few facts about it. */
export function AboutScreen() {
  const goBack = useGoBack();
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
    <SafeAreaView className="flex-1 bg-background">
      <HStack className="items-center gap-3 px-4 pb-6 pt-2">
        <Button size="icon" className="h-12 w-12 rounded-full" onPress={goBack} accessibilityLabel="Back">
          <ButtonIcon as={ArrowLeft} className="h-6 w-6" />
        </Button>
        <Text className="flex-1 text-center font-label" accessibilityRole="header">
          About
        </Text>
        <Box className="w-12" />
      </HStack>
      <ScrollView contentContainerClassName="gap-6 px-4 pb-8">
        <VStack className="gap-1">
          <Heading size="xl" className="font-heading font-normal">
            {book.title}
          </Heading>
          <Text>{book.author}</Text>
        </VStack>
        <Card className="rounded-2xl bg-secondary p-0">
          {facts.map((fact, index) => (
            <Box key={fact.label}>
              {index > 0 ? <Divider className="bg-border" /> : null}
              <HStack className="justify-between gap-4 px-4 py-3">
                <Text className="text-muted-foreground">{fact.label}</Text>
                <Text className="flex-1 text-right" numberOfLines={2}>
                  {fact.value}
                </Text>
              </HStack>
            </Box>
          ))}
        </Card>
        {book.description.trim().length > 0 ? (
          <Text size="lg" className="leading-7 text-muted-foreground" selectable>
            {book.description}
          </Text>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
