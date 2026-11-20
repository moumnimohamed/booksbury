import { useRouter } from 'expo-router';
import { FlatList, View } from 'react-native';

import { BookListItem } from '@/components/audiobook/BookListItem';
import { FeaturedCard } from '@/components/audiobook/FeaturedCard';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { IconButton } from '@/components/ui/IconButton';
import { Logo } from '@/components/ui/Logo';
import { Screen } from '@/components/ui/Screen';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { useBooks, useFeaturedBook } from '@/hooks/useLibrary';
import { usePlayBook } from '@/hooks/usePlayBook';
import { useLibraryStore } from '@/store/libraryStore';
import { useProgressStore } from '@/store/progressStore';
import { useTheme } from '@/theme';
import type { Audiobook } from '@/types/audiobook';
import { bookMeta } from '@/utils/bookFormat';

/** Home (Figma node 4:517): featured book and the list of imported books. */
export function HomeScreen() {
  const router = useRouter();
  const { spacing } = useTheme();
  const books = useBooks();
  const featured = useFeaturedBook();
  const progress = useProgressStore((state) => state.progress);
  const toggleSaved = useLibraryStore((state) => state.toggleSaved);
  const playBook = usePlayBook();

  const openBook = (book: Audiobook): void => {
    router.push({ pathname: '/book/[id]', params: { id: book.id } });
  };

  return (
    <Screen>
      <ScreenHeader
        left={<Logo />}
        right={
          <>
            <IconButton icon="add" label="Import from YouTube" color="icon" onPress={() => router.push('/import')} />
            <IconButton icon="search" label="Search" onPress={() => router.push('/search')} />
          </>
        }
      />
      <FlatList
        data={books}
        keyExtractor={(book) => book.id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: spacing.screen, paddingBottom: spacing.xl }}
        ItemSeparatorComponent={() => <View style={{ height: spacing.component }} />}
        ListHeaderComponent={
          featured ? (
            <View style={{ gap: spacing.component, marginBottom: spacing.component }}>
              <FeaturedCard
                book={featured}
                progress={progress[featured.id]}
                onPress={() => openBook(featured)}
                onPlay={() => playBook(featured)}
                onToggleSaved={() => void toggleSaved(featured.id)}
              />
              <AppText variant="title" accessibilityRole="header">
                Your Audiobooks
              </AppText>
            </View>
          ) : undefined
        }
        ListEmptyComponent={
          <EmptyState
            icon="logo-book"
            title="Your shelf is empty"
            message="Turn a YouTube audiobook into a book with chapters. Paste its link to get started.">
            <Button label="Import from YouTube" icon="add" variant="accent" onPress={() => router.push('/import')} />
            <Button label="Explore Audiobooks" variant="outline" onPress={() => router.push('/explore')} />
          </EmptyState>
        }
        renderItem={({ item }) => (
          <BookListItem
            title={item.title}
            author={item.author}
            thumbnailUrl={item.thumbnailUrl}
            meta={bookMeta(item, progress[item.id])}
            positionSec={progress[item.id]?.positionSec}
            durationSec={progress[item.id]?.durationSec}
            onPress={() => openBook(item)}
          />
        )}
      />
    </Screen>
  );
}
