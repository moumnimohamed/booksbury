import { Heading } from '@/components/ui/heading';
import { Pressable } from '@/components/ui/pressable';
import { Progress, ProgressFilledTrack } from '@/components/ui/progress';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { layout } from '@/constants/layout';
import { progressRatio } from '@/utils/time';

import { Cover } from './Cover';

type BookListItemProps = {
  title: string;
  author: string;
  thumbnailUrl: string | null;
  /** Small line under the author, for example "12 chapters · 5h 20m". */
  meta: string;
  onPress: () => void;
  /** Listening progress, shown as a thin bar when started. */
  positionSec?: number;
  durationSec?: number;
};

/** Library row: a small tall cover, the title in serif, the author and a progress line. */
export function BookListItem({ title, author, thumbnailUrl, meta, onPress, positionSec = 0, durationSec = 0 }: BookListItemProps) {
  const ratio = progressRatio(positionSec, durationSec);
  return (
    <Pressable
      onPress={onPress}
      accessibilityLabel={`${title}, ${author}`}
      className="flex-row items-center gap-4 data-[active=true]:opacity-70">
      <Cover uri={thumbnailUrl} width={56} aspectRatio={layout.coverAspectRatio} rounded="rounded" />
      <VStack className="flex-1 gap-0.5">
        <Heading size="sm" className="font-heading font-normal" numberOfLines={1}>
          {title}
        </Heading>
        <Text size="sm" numberOfLines={1}>
          {author}
        </Text>
        <Text size="xs" className="text-muted-foreground" numberOfLines={1}>
          {meta}
        </Text>
        {ratio > 0 ? (
          <Progress value={ratio * 100} className="mt-1 h-1 bg-border">
            <ProgressFilledTrack className="bg-brand" />
          </Progress>
        ) : null}
      </VStack>
    </Pressable>
  );
}
