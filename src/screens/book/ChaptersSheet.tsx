import { useRouter } from 'expo-router';
import { ChevronRight, List } from 'lucide-react-native';

import { ChapterRow } from '@/components/audiobook/ChapterRow';
import { Card } from '@/components/ui/card';
import { Heading } from '@/components/ui/heading';
import { HStack } from '@/components/ui/hstack';
import { Icon } from '@/components/ui/icon';
import { Pressable } from '@/components/ui/pressable';
import { ScrollView } from '@/components/ui/scroll-view';
import { Text } from '@/components/ui/text';
import { useBookPlayer } from '@/hooks/useBookPlayer';
import type { Audiobook } from '@/types/audiobook';

type ChaptersSheetProps = {
  book: Audiobook;
  onClose: () => void;
};

/** The chapter list, shown in the book sheet. Picking a chapter plays it and closes the sheet. */
export function ChaptersSheet({ book, onClose }: ChaptersSheetProps) {
  const router = useRouter();
  const player = useBookPlayer(book);

  return (
    <>
      <Heading size="xl" className="px-4 pb-2 pt-3 font-heading font-normal">
        Chapters
      </Heading>
      <ScrollView className="grow-0" contentContainerClassName="px-4 pb-6">
        {book.chapters.map((chapter) => (
          <ChapterRow
            key={chapter.id}
            chapter={chapter}
            active={chapter.index === player.chapterIndex}
            playing={player.isPlaying}
            disabled={!player.hasAudio}
            onPress={() => {
              void player.playChapter(chapter.index);
              onClose();
            }}
          />
        ))}
        {/* A book without timestamps is one long chapter. Chapters can be added from its description. */}
        <Card className="mt-2 rounded-2xl bg-secondary p-0">
          <Pressable
            onPress={() => {
              onClose();
              router.push({ pathname: '/book/[id]/edit-chapters', params: { id: book.id } });
            }}
            className="min-h-14 flex-row items-center gap-3 px-4 data-[active=true]:opacity-60">
            <Icon as={List} size="lg" />
            <Text className="flex-1">{book.chapters.length > 1 ? 'Edit chapters' : 'Add chapters from timestamps'}</Text>
            <HStack>
              <Icon as={ChevronRight} size="lg" className="text-muted-foreground" />
            </HStack>
          </Pressable>
        </Card>
      </ScrollView>
    </>
  );
}
