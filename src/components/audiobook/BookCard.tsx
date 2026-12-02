import { Box } from '@/components/ui/box';
import { Heading } from '@/components/ui/heading';
import { Pressable } from '@/components/ui/pressable';
import { Progress, ProgressFilledTrack } from '@/components/ui/progress';
import { Spinner } from '@/components/ui/spinner';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { layout } from '@/constants/layout';

import { Cover } from './Cover';

type BookCardProps = {
  title: string;
  author: string;
  coverUri: string | null;
  onPress: () => void;
  /** Between 0 and 1. A thin bar is shown under the cover when above 0. */
  progress?: number;
  width?: number;
  /** Shows a spinner on the cover and ignores taps, while the book is being added. */
  loading?: boolean;
};

/** Tall cover with the title and author under it (Figma Home, "Book" component). */
export function BookCard({ title, author, coverUri, onPress, progress = 0, width, loading = false }: BookCardProps) {
  const side = width ?? layout.bookCardWidth;
  return (
    <Pressable
      onPress={onPress}
      disabled={loading}
      accessibilityLabel={`${title}, ${author}`}
      accessibilityState={{ busy: loading }}
      className="gap-3 data-[active=true]:opacity-80"
      style={{ width: side }}>
      <Box className="rounded-lg shadow-md">
        <Cover uri={coverUri} aspectRatio={layout.coverAspectRatio} />
        {loading ? (
          <Box className="absolute inset-0 items-center justify-center rounded-lg bg-black/40">
            <Spinner color="#FFFFFF" />
          </Box>
        ) : null}
      </Box>
      <VStack className="gap-0.5">
        <Heading size="sm" className="font-heading font-normal" numberOfLines={1}>
          {title}
        </Heading>
        <Text size="sm" numberOfLines={1}>
          {author}
        </Text>
        {progress > 0 ? (
          <Progress value={progress * 100} className="mt-1 h-1 bg-border">
            <ProgressFilledTrack className="bg-brand" />
          </Progress>
        ) : null}
      </VStack>
    </Pressable>
  );
}
