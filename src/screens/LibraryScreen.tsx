import { useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, View } from 'react-native';

import { BookListItem } from '@/components/audiobook/BookListItem';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { IconButton } from '@/components/ui/IconButton';
import { OptionChips } from '@/components/ui/OptionChips';
import { Screen } from '@/components/ui/Screen';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { useBooks } from '@/hooks/useLibrary';
import { useProgressStore } from '@/store/progressStore';
import { useTheme } from '@/theme';
import type { Audiobook, PlaybackProgress } from '@/types/audiobook';
import { bookMeta } from '@/utils/bookFormat';

const FILTERS = ['All', 'Saved', 'In Progress', 'Finished'] as const;
type Filter = (typeof FILTERS)[number];

const matches = (filter: Filter, book: Audiobook, progress?: PlaybackProgress): boolean => {
  switch (filter) {
    case 'Saved':
      return book.saved;
    case 'In Progress':
      return !!progress && !progress.finished && progress.positionSec > 0;
    case 'Finished':
      return !!progress?.finished;
    default:
      return true;
  }
};

/** Library: every imported audiobook with its listening progress. */
export function LibraryScreen() {
  const router = useRouter();
  const { spacing } = useTheme();
  const books = useBooks();
  const progress = useProgressStore((state) => state.progress);
  const [filter, setFilter] = useState<Filter>('All');

  const visible = books.filter((book) => matches(filter, book, progress[book.id]));

  return (
    <Screen>
      <ScreenHeader
        title="Library"
        right={
          <>
            <IconButton icon="add" label="Import from YouTube" color="icon" onPress={() => router.push('/import')} />
            <IconButton icon="search" label="Search" onPress={() => router.push('/search')} />
          </>
        }
      />
      <FlatList
        data={visible}
        keyExtractor={(book) => book.id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: spacing.screen, paddingBottom: spacing.xl }}
        ItemSeparatorComponent={() => <View style={{ height: spacing.component }} />}
        ListHeaderComponent={
          <View style={{ marginBottom: spacing.component }}>
            <OptionChips options={FILTERS} selected={filter} onSelect={setFilter} format={(value) => value} />
          </View>
        }
        ListEmptyComponent={
          books.length === 0 ? (
            <EmptyState icon="save" title="No audiobooks yet" message="Books you import from YouTube are kept here.">
              <Button label="Import from YouTube" icon="add" variant="accent" onPress={() => router.push('/import')} />
            </EmptyState>
          ) : (
            <EmptyState icon="save" title={`Nothing in "${filter}"`} message="Choose another filter to see your books." />
          )
        }
        renderItem={({ item }) => (
          <BookListItem
            title={item.title}
            author={item.author}
            thumbnailUrl={item.thumbnailUrl}
            meta={bookMeta(item, progress[item.id])}
            positionSec={progress[item.id]?.positionSec}
            durationSec={progress[item.id]?.durationSec}
            onPress={() => router.push({ pathname: '/book/[id]', params: { id: item.id } })}
          />
        )}
      />
    </Screen>
  );
}
