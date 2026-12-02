import { openBrowserAsync } from 'expo-web-browser';
import { useRouter, type Href } from 'expo-router';
import type { LucideIcon } from 'lucide-react-native';
import { AlignLeft, Book, Bookmark, BookmarkCheck, ChevronRight, List, MonitorPlay, Music, Share, Trash2 } from 'lucide-react-native';
import { Share as ShareSheet } from 'react-native';

import { Card } from '@/components/ui/card';
import { Divider } from '@/components/ui/divider';
import { Heading } from '@/components/ui/heading';
import { Icon } from '@/components/ui/icon';
import { Pressable } from '@/components/ui/pressable';
import { ScrollView } from '@/components/ui/scroll-view';
import { Text } from '@/components/ui/text';
import { useDeleteBook } from '@/hooks/useDeleteBook';
import { audioSourceService } from '@/services/audio/audioSourceService';
import { useLibraryStore } from '@/store/libraryStore';
import { useTranscriptStore } from '@/store/transcriptStore';
import type { Audiobook } from '@/types/audiobook';
import { transcriptToText } from '@/utils/captionParser';

import type { BookSheetKind } from './BookSheets';

type OptionsSheetProps = {
  book: Audiobook;
  onClose: () => void;
  /** Swaps the sheet content, for example to the chapter list. */
  onOpen: (kind: BookSheetKind) => void;
};

type Row = { icon: LucideIcon; title: string; value?: string; onPress: () => void; danger?: boolean; chevron?: boolean };

/** A group of tappable rows in a beige card, built from gluestack parts. */
function rows(items: Row[]) {
  return (
    <Card className="rounded-2xl bg-secondary p-0">
      {items.map((item, index) => (
        <Pressable key={item.title} onPress={item.onPress} className="data-[active=true]:opacity-60">
          {index > 0 ? <Divider className="ml-12 bg-border" /> : null}
          <Card className="min-h-14 flex-row items-center gap-3 bg-transparent px-4 py-0">
            <Icon as={item.icon} size="lg" className={item.danger ? 'text-destructive' : 'text-foreground'} />
            <Text className={`flex-1 ${item.danger ? 'text-destructive' : ''}`} numberOfLines={1}>
              {item.title}
            </Text>
            {item.value ? (
              <Text size="sm" className="text-muted-foreground" numberOfLines={1}>
                {item.value}
              </Text>
            ) : null}
            {item.chevron ? <Icon as={ChevronRight} size="lg" className="text-muted-foreground" /> : null}
          </Card>
        </Pressable>
      ))}
    </Card>
  );
}

/** The "…" menu of a book: everything that is not listening. */
export function OptionsSheet({ book, onClose, onOpen }: OptionsSheetProps) {
  const router = useRouter();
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
    void ShareSheet.share({ title: book.title, message: `${book.title}\n\n${transcriptToText(transcript.segments)}` });
  };

  const remove = async (): Promise<void> => {
    onClose();
    if (await deleteBook(book)) {
      if (router.canDismiss()) router.dismissAll();
      router.navigate('/library');
    }
  };

  return (
    <ScrollView className="grow-0" contentContainerClassName="gap-4 px-4 pb-6 pt-3">
      <Heading size="xl" className="font-heading font-normal" numberOfLines={2}>
        {book.title}
      </Heading>

      {rows([
        { icon: book.saved ? BookmarkCheck : Bookmark, title: book.saved ? 'Saved' : 'Save', onPress: () => void toggleSaved(book.id) },
        { icon: AlignLeft, title: 'Read along', chevron: true, onPress: () => go({ pathname: '/book/[id]/read', params: { id: book.id } }) },
        { icon: List, title: 'Chapters', value: String(book.chapters.length), chevron: true, onPress: () => onOpen('chapters') },
        { icon: Book, title: 'About this book', chevron: true, onPress: () => go({ pathname: '/book/[id]/about', params: { id: book.id } }) },
      ])}

      {rows([
        {
          icon: Music,
          title: 'Audio',
          value: book.audioSource ? audioSourceService.describe(book.audioSource) : 'None',
          chevron: true,
          onPress: () => go({ pathname: '/book/[id]/audio', params: { id: book.id } }),
        },
        { icon: List, title: 'Edit chapters', chevron: true, onPress: () => go({ pathname: '/book/[id]/edit-chapters', params: { id: book.id } }) },
      ])}

      {rows([
        ...(transcript ? [{ icon: Share, title: 'Share the text', onPress: share }] : []),
        ...(book.sourceUrl ? [{ icon: MonitorPlay, title: 'Open on YouTube', onPress: () => void openBrowserAsync(book.sourceUrl) }] : []),
        { icon: Trash2, title: 'Delete book', danger: true, onPress: () => void remove() },
      ])}
    </ScrollView>
  );
}
