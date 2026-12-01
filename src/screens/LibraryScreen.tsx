import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, View } from 'react-native';

import { BookListItem } from '@/components/audiobook/BookListItem';
import { SwipeToDelete } from '@/components/audiobook/SwipeToDelete';
import { EmptyState } from '@/components/ui/EmptyState';
import { OptionChips } from '@/components/ui/OptionChips';
import { FloatingActionMenu } from '@/components/ui/FloatingActionMenu';
import { Screen } from '@/components/ui/Screen';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { useBottomSpace } from '@/hooks/useBottomSpace';
import { useDeleteBook } from '@/hooks/useDeleteBook';
import { useFlashcardStore } from '@/store/flashcardStore';
import { useBooks } from '@/hooks/useLibrary';
import { coverService } from '@/services/cover/coverService';
import { useProgressStore } from '@/store/progressStore';
import { useTheme } from '@/theme';
import type { Audiobook, PlaybackProgress } from '@/types/audiobook';
import { bookMeta } from '@/utils/bookFormat';

import { FlashcardList } from './FlashcardsScreen';

const SECTIONS = [
  { key: 'books', label: 'Books' },
  { key: 'flashcards', label: 'Flashcards' },
] as const;
type Section = (typeof SECTIONS)[number]['key'];

const FILTERS = ['All', 'Saved', 'In progress', 'Finished'] as const;
type Filter = (typeof FILTERS)[number];

const matches = (filter: Filter, book: Audiobook, progress?: PlaybackProgress): boolean => {
  switch (filter) {
    case 'Saved':
      return book.saved;
    case 'In progress':
      return !!progress && !progress.finished && progress.positionSec > 0;
    case 'Finished':
      return !!progress?.finished;
    default:
      return true;
  }
};

function BookList() {
  const router = useRouter();
  const { spacing } = useTheme();
  const bottomSpace = useBottomSpace();
  const books = useBooks();
  const progress = useProgressStore((state) => state.progress);
  const [filter, setFilter] = useState<Filter>('All');
  const deleteBook = useDeleteBook();

  const visible = books.filter((book) => matches(filter, book, progress[book.id]));

  return (
    <FlatList
      data={visible}
      keyExtractor={(book) => book.id}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: spacing.screen, paddingBottom: bottomSpace + 72 }}
      ItemSeparatorComponent={() => <View style={{ height: spacing.lg }} />}
      ListHeaderComponent={
        books.length > 0 ? (
          <View style={{ marginBottom: spacing.xl }}>
            <OptionChips options={FILTERS} selected={filter} onSelect={setFilter} format={(value) => value} />
          </View>
        ) : undefined
      }
      ListEmptyComponent={
        books.length === 0 ? (
          <EmptyState icon="bookmark" title="No books yet" message="Books you add from Home or Search appear here." />
        ) : (
          <EmptyState icon="bookmark" title={`Nothing in "${filter}"`} />
        )
      }
      renderItem={({ item }) => (
        <SwipeToDelete label={item.title} onDelete={() => deleteBook(item)}>
          <BookListItem
            title={item.title}
            author={item.author}
            thumbnailUrl={coverService.resolveUri(item)}
            meta={bookMeta(item, progress[item.id])}
            positionSec={progress[item.id]?.positionSec}
            durationSec={progress[item.id]?.durationSec}
            onPress={() => router.navigate({ pathname: '/book/[id]', params: { id: item.id } })}
          />
        </SwipeToDelete>
      )}
    />
  );
}

/** Library (Figma tab 3): your books, and the flashcards saved while reading. */
export function LibraryScreen() {
  const router = useRouter();
  const { spacing } = useTheme();
  const params = useLocalSearchParams<{ section?: string }>();
  const asSection = (value?: string): Section => (value === 'flashcards' ? 'flashcards' : 'books');
  const [section, setSection] = useState<Section>(asSection(params.section));
  const cardCount = useFlashcardStore((state) => state.cards.length);
  // "See flashcards" in the reader opens this tab on Flashcards. Adjusted during render, as React recommends.
  const [sectionParam, setSectionParam] = useState(params.section);
  if (params.section !== sectionParam) {
    setSectionParam(params.section);
    if (params.section) setSection(asSection(params.section));
  }

  return (
    <Screen>
      <ScreenHeader title="Library" />
      <View style={{ paddingHorizontal: spacing.screen, marginBottom: spacing.lg }}>
        <SegmentedControl options={SECTIONS} selected={section} onSelect={setSection} />
      </View>
      {section === 'books' ? <BookList /> : <FlashcardList />}
      <FloatingActionMenu
        actions={[
          { icon: 'play', label: 'Study flashcards', disabled: cardCount === 0, onPress: () => router.navigate('/study') },
          { icon: 'text', label: 'Add a flashcard', onPress: () => router.navigate('/flashcard') },
          { icon: 'book', label: 'Add a book', onPress: () => router.navigate('/import') },
        ]}
      />
    </Screen>
  );
}
