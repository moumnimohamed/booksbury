import { useRouter, type Href } from 'expo-router';
import { openBrowserAsync } from 'expo-web-browser';
import ALargeSmall from 'lucide-react-native/icons/a-large-small';
import Book from 'lucide-react-native/icons/book';
import Bookmark from 'lucide-react-native/icons/bookmark';
import BookmarkCheck from 'lucide-react-native/icons/bookmark-check';
import ImageIcon from 'lucide-react-native/icons/image';
import List from 'lucide-react-native/icons/list';
import MonitorPlay from 'lucide-react-native/icons/monitor-play';
import Music from 'lucide-react-native/icons/music';
import Search from 'lucide-react-native/icons/search';
import Share from 'lucide-react-native/icons/share';
import Sparkles from 'lucide-react-native/icons/sparkles';
import Trash2 from 'lucide-react-native/icons/trash-2';
import { ScrollView, Share as ShareSheet, StyleSheet } from 'react-native';

import { OptionRows } from '@/components/audiobook/OptionRows';
import { Text } from '@/components/ui/Text';
import { useDeleteBook } from '@/hooks/useDeleteBook';
import { useGenerateCover } from '@/hooks/useGenerateCover';
import { audioSourceService } from '@/services/audio/audioSourceService';
import { useLibraryStore } from '@/store/libraryStore';
import { useTranscriptStore } from '@/store/transcriptStore';
import { space } from '@/theme/tokens';
import type { Audiobook } from '@/types/audiobook';
import { transcriptToText } from '@/utils/captionParser';

import type { BookSheetKind } from './useBookSheets';

const styles = StyleSheet.create({
  // The sheet is as tall as its content, up to its own limit: the list shrinks and scrolls inside it.
  list: { flexGrow: 0 },
  content: { gap: space[4], paddingHorizontal: space[4], paddingTop: space[2], paddingBottom: space[5] },
});

type OptionsSheetProps = {
  book: Audiobook;
  onClose: () => void;
  /** Swaps the sheet content, for example to the chapter list. */
  onOpen: (kind: BookSheetKind) => void;
};

/** The "…" menu of a book: everything that is not listening. */
export const OptionsSheet = ({ book, onClose, onOpen }: OptionsSheetProps) => {
  const router = useRouter();
  const toggleSaved = useLibraryStore((state) => state.toggleSaved);
  const setCover = useLibraryStore((state) => state.setCover);
  const isPaintingCover = useLibraryStore((state) => !!state.paintingCovers[book.id]);
  const generateCover = useGenerateCover();
  const transcript = useTranscriptStore((state) => state.transcripts[book.id]);
  const deleteBook = useDeleteBook();

  /** Closes the sheet, then opens a screen. */
  const go = (href: Href): void => {
    onClose();
    router.push(href);
  };

  const handleShare = (): void => {
    if (!transcript) return;
    void ShareSheet.share({ title: book.title, message: `${book.title}\n\n${transcriptToText(transcript.segments)}` });
  };

  const coverTitle = (): string => {
    if (isPaintingCover) return 'Generating cover…';
    return book.cover ? 'New cover' : 'Generate cover';
  };

  const handleGenerateCover = (): void => {
    if (!isPaintingCover) generateCover(book.id);
  };

  const handleDelete = async (): Promise<void> => {
    onClose();
    if (await deleteBook(book)) {
      if (router.canDismiss()) router.dismissAll();
      router.navigate('/library');
    }
  };

  return (
    <ScrollView style={styles.list} contentContainerStyle={styles.content}>
      <Text variant="title" numberOfLines={2} accessibilityRole="header">
        {book.title}
      </Text>

      <OptionRows
        items={[
          {
            icon: book.saved ? BookmarkCheck : Bookmark,
            title: book.saved ? 'Saved' : 'Save',
            isSelected: book.saved,
            onPress: () => void toggleSaved(book.id),
          },
          { icon: List, title: 'Chapters', value: String(book.chapters.length), hasChevron: true, onPress: () => onOpen('chapters') },
          { icon: Search, title: 'Search in text', hasChevron: true, onPress: () => onOpen('search') },
          { icon: ALargeSmall, title: 'Text settings', hasChevron: true, onPress: () => onOpen('reader') },
          { icon: Book, title: 'About this book', hasChevron: true, onPress: () => go({ pathname: '/book/[id]/about', params: { id: book.id } }) },
        ]}
      />

      <OptionRows
        items={[
          {
            icon: Music,
            title: 'Audio',
            value: book.audioSource ? audioSourceService.describe(book.audioSource) : 'None',
            hasChevron: true,
            onPress: () => go({ pathname: '/book/[id]/audio', params: { id: book.id } }),
          },
          { icon: List, title: 'Edit chapters', hasChevron: true, onPress: () => go({ pathname: '/book/[id]/edit-chapters', params: { id: book.id } }) },
        ]}
      />

      <OptionRows
        items={[
          { icon: Sparkles, title: coverTitle(), onPress: handleGenerateCover },
          ...(book.cover ? [{ icon: ImageIcon, title: 'Use video thumbnail', onPress: () => void setCover(book.id, null) }] : []),
        ]}
      />

      <OptionRows
        items={[
          ...(transcript ? [{ icon: Share, title: 'Share the text', onPress: handleShare }] : []),
          ...(book.sourceUrl ? [{ icon: MonitorPlay, title: 'Open on YouTube', onPress: () => void openBrowserAsync(book.sourceUrl) }] : []),
          { icon: Trash2, title: 'Delete book', isDanger: true, onPress: () => void handleDelete() },
        ]}
      />
    </ScrollView>
  );
};
