import { useLocalSearchParams, useRouter } from 'expo-router';
import { Book, Bookmark, GraduationCap, Plus, Type } from 'lucide-react-native';
import { useState } from 'react';
import { FlatList } from 'react-native';

import { BookListItem } from '@/components/audiobook/BookListItem';
import { SwipeToDelete } from '@/components/audiobook/SwipeToDelete';
import { Box } from '@/components/ui/box';
import { Button, ButtonText } from '@/components/ui/button';
import { Center } from '@/components/ui/center';
import { Fab, FabIcon } from '@/components/ui/fab';
import { Heading } from '@/components/ui/heading';
import { HStack } from '@/components/ui/hstack';
import { Icon } from '@/components/ui/icon';
import { Menu, MenuItem, MenuItemLabel } from '@/components/ui/menu';
import { SafeAreaView } from '@/components/ui/safe-area-view';
import { ScrollView } from '@/components/ui/scroll-view';
import { Text } from '@/components/ui/text';
import { useBottomSpace } from '@/hooks/useBottomSpace';
import { useDeleteBook } from '@/hooks/useDeleteBook';
import { useBooks } from '@/hooks/useLibrary';
import { coverService } from '@/services/cover/coverService';
import { useFlashcardStore } from '@/store/flashcardStore';
import { useProgressStore } from '@/store/progressStore';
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
      contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: bottomSpace + 72, gap: 16 }}
      ListHeaderComponent={
        books.length > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-4 mb-4" contentContainerClassName="gap-2 px-4">
            {FILTERS.map((value) => (
              <Button
                key={value}
                variant={value === filter ? 'default' : 'secondary'}
                className="h-11 rounded-full px-5"
                onPress={() => setFilter(value)}>
                <ButtonText>{value}</ButtonText>
              </Button>
            ))}
          </ScrollView>
        ) : undefined
      }
      ListEmptyComponent={
        <Center className="gap-2 py-12">
          <Box className="mb-1 h-16 w-16 items-center justify-center rounded-full bg-muted">
            <Icon as={Bookmark} size="xl" />
          </Box>
          <Heading size="lg" className="font-heading font-normal">
            {books.length === 0 ? 'No books yet' : `Nothing in "${filter}"`}
          </Heading>
          {books.length === 0 ? <Text className="text-center text-muted-foreground">Books you add from Home or Search appear here.</Text> : null}
        </Center>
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

/** Library (Figma tab 3): your books and your flashcards. Add and study from the floating "+". */
export function LibraryScreen() {
  const router = useRouter();
  const bottomSpace = useBottomSpace();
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
    <SafeAreaView edges={['top']} className="flex-1 bg-background">
      <Heading size="2xl" className="px-4 pb-4 pt-2 font-heading font-normal">
        Library
      </Heading>
      <HStack className="mx-4 mb-4 gap-1 rounded-full bg-secondary p-1">
        {SECTIONS.map((option) => (
          <Button
            key={option.key}
            variant={option.key === section ? 'default' : 'ghost'}
            className="h-10 flex-1 rounded-full"
            onPress={() => setSection(option.key)}>
            <ButtonText className={option.key === section ? '' : 'text-foreground'}>{option.label}</ButtonText>
          </Button>
        ))}
      </HStack>
      {section === 'books' ? <BookList /> : <FlashcardList />}

      {/* Floating "+": study, add a flashcard, add a book. */}
      <Menu
        placement="top right"
        offset={8}
        trigger={(triggerProps) => (
          <Fab
            {...triggerProps}
            size="lg"
            placement="bottom right"
            className="h-14 w-14 bg-brand p-0"
            style={{ bottom: bottomSpace - 12 }}
            accessibilityLabel="Add or study">
            <FabIcon as={Plus} className="h-6 w-6 text-brand-foreground" />
          </Fab>
        )}>
        <MenuItem key="study" textValue="Study flashcards" disabled={cardCount === 0} onPress={() => router.navigate('/study')} className="gap-3">
          <Icon as={GraduationCap} size="lg" />
          <MenuItemLabel>Study flashcards</MenuItemLabel>
        </MenuItem>
        <MenuItem key="card" textValue="Add a flashcard" onPress={() => router.navigate('/flashcard')} className="gap-3">
          <Icon as={Type} size="lg" />
          <MenuItemLabel>Add a flashcard</MenuItemLabel>
        </MenuItem>
        <MenuItem key="book" textValue="Add a book" onPress={() => router.navigate('/import')} className="gap-3">
          <Icon as={Book} size="lg" />
          <MenuItemLabel>Add a book</MenuItemLabel>
        </MenuItem>
      </Menu>
    </SafeAreaView>
  );
}
