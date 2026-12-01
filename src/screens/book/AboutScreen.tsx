import { useLocalSearchParams } from 'expo-router';
import { ScrollView, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { ListGroup } from '@/components/ui/ListRow';
import { RoundIconButton } from '@/components/ui/RoundIconButton';
import { Screen } from '@/components/ui/Screen';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { useBook, useBookProgress } from '@/hooks/useLibrary';
import { useTheme } from '@/theme';
import { chapterCountLabel, formatDate, progressPercent } from '@/utils/bookFormat';
import { formatDuration } from '@/utils/time';

import { useGoBack } from './useGoBack';

function Fact({ label, value }: { label: string; value: string }) {
  const { spacing } = useTheme();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: spacing.lg, paddingHorizontal: spacing.lg, paddingVertical: spacing.md }}>
      <AppText variant="body" color="textSecondary">
        {label}
      </AppText>
      <AppText variant="body" align="right" numberOfLines={2} style={{ flex: 1 }}>
        {value}
      </AppText>
    </View>
  );
}

/** The description of the book and a few facts about it. */
export function AboutScreen() {
  const goBack = useGoBack();
  const { spacing } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const book = useBook(id);
  const progress = useBookProgress(id);
  if (!book) return null;

  return (
    <Screen>
      <ScreenHeader title="About" left={<RoundIconButton icon="arrow-left" label="Back" onPress={goBack} />} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: spacing.screen, paddingBottom: spacing.xxl, gap: spacing.xl }}>
        <View style={{ gap: spacing.xs }}>
          <AppText variant="title">{book.title}</AppText>
          <AppText variant="body">{book.author}</AppText>
        </View>
        <ListGroup>
          <Fact label="Length" value={book.durationSec > 0 ? formatDuration(book.durationSec) : 'Unknown'} />
          <Fact label="Chapters" value={chapterCountLabel(book)} />
          <Fact label="Listened" value={`${progressPercent(progress)}%`} />
          <Fact label="Published" value={formatDate(book.publishedAt)} />
          <Fact label="Added" value={formatDate(book.addedAt)} />
        </ListGroup>
        {book.description.trim().length > 0 ? (
          <AppText variant="paragraph" color="textSecondary" selectable>
            {book.description}
          </AppText>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
