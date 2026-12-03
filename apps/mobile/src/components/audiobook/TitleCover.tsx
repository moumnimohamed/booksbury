import BookOpen from 'lucide-react-native/icons/book-open';
import type { DimensionValue } from 'react-native';

import { Box } from '@/components/ui/Box';
import { Icon } from '@/components/ui/Icon';
import { Text } from '@/components/ui/Text';
import { layout } from '@/constants/layout';

const TITLE_LINES = 5;
const AUTHOR_LINES = 2;
const MARK_SIZE = 20;

type TitleCoverProps = {
  title: string;
  author: string;
  width?: DimensionValue;
};

/**
 * A plain cover drawn in the app: the title and author on a neutral card,
 * with the shape of a book cover. Shown for a suggested book until its AI
 * cover is painted. Decorative: the title is written next to it, so screen
 * readers skip it.
 */
export const TitleCover = ({ title, author, width = '100%' }: TitleCoverProps) => {
  return (
    <Box
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      bg="surface100"
      radius="md"
      border
      p={3}
      gap={2}
      style={{ width, aspectRatio: layout.coverAspectRatio }}>
      <Icon as={BookOpen} size={MARK_SIZE} color="inkSubtle" />
      <Box flex justify="center">
        <Text variant="headline" numberOfLines={TITLE_LINES}>
          {title}
        </Text>
      </Box>
      {!!author && (
        <Text variant="caption" color="inkMuted" numberOfLines={AUTHOR_LINES}>
          {author}
        </Text>
      )}
    </Box>
  );
};
