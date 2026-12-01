import { openBrowserAsync } from 'expo-web-browser';
import { useRouter, type Href } from 'expo-router';
import { ScrollView, Share, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { ListGroup, ListRow } from '@/components/ui/ListRow';
import { useDeleteBook } from '@/hooks/useDeleteBook';
import { audioSourceService } from '@/services/audio/audioSourceService';
import { useLibraryStore } from '@/store/libraryStore';
import { useTranscriptStore } from '@/store/transcriptStore';
import { useTheme } from '@/theme';
import type { Audiobook } from '@/types/audiobook';
import { transcriptToText } from '@/utils/captionParser';

import type { BookSheetKind } from './BookSheets';

type OptionsSheetProps = {
  book: Audiobook;
  onClose: () => void;
  /** Swaps the sheet content, for example to the chapter list. */
  onOpen: (kind: BookSheetKind) => void;
};

/** The "…" menu of a book: everything that is not listening. */
export function OptionsSheet({ book, onClose, onOpen }: OptionsSheetProps) {
  const router = useRouter();
  const { spacing } = useTheme();
  const toggleSaved = useLibraryStore((state) => state.toggleSaved);
  const transcript = useTranscriptStore((state) => state.transcripts[book.id]);
  const deleteBook = useDeleteBook();

  /** Closes the sheet, then opens a screen. */
  const go = (href: Href): void => {
    onClose();
    router.push(href);
  };

  const share = (): void => {
    if (!transcript) return;
    void Share.share({ title: book.title, message: `${book.title}\n\n${transcriptToText(transcript.segments)}` });
  };

  const remove = async (): Promise<void> => {
    onClose();
    if (await deleteBook(book)) {
      if (router.canDismiss()) router.dismissAll();
      router.navigate('/library');
    }
  };

  return (
    <ScrollView
      style={{ flexGrow: 0 }}
      contentContainerStyle={{ padding: spacing.screen, paddingTop: spacing.md, paddingBottom: spacing.xl, gap: spacing.lg }}>
      <AppText variant="title" numberOfLines={2} accessibilityRole="header">
        {book.title}
      </AppText>

      <ListGroup>
        <ListRow
          icon={book.saved ? 'bookmark-active' : 'bookmark'}
          title={book.saved ? 'Saved' : 'Save'}
          onPress={() => void toggleSaved(book.id)}
          trailing={<View />}
        />
        <ListRow icon="text" title="Read along" onPress={() => go({ pathname: '/book/[id]/read', params: { id: book.id } })} />
        <ListRow icon="list" title="Chapters" value={String(book.chapters.length)} onPress={() => onOpen('chapters')} />
        <ListRow icon="book" title="About this book" onPress={() => go({ pathname: '/book/[id]/about', params: { id: book.id } })} />
      </ListGroup>

      <ListGroup>
        <ListRow
          icon="music"
          title="Audio"
          value={book.audioSource ? audioSourceService.describe(book.audioSource) : 'None'}
          onPress={() => go({ pathname: '/book/[id]/audio', params: { id: book.id } })}
        />
        <ListRow icon="list" title="Edit chapters" onPress={() => go({ pathname: '/book/[id]/edit-chapters', params: { id: book.id } })} />
      </ListGroup>

      <ListGroup>
        {transcript ? <ListRow icon="share" title="Share the text" onPress={share} trailing={<View />} /> : null}
        {book.sourceUrl ? (
          <ListRow icon="youtube" title="Open on YouTube" onPress={() => void openBrowserAsync(book.sourceUrl)} trailing={<View />} />
        ) : null}
        <ListRow icon="trash" title="Delete book" tone="danger" onPress={() => void remove()} />
      </ListGroup>
    </ScrollView>
  );
}
