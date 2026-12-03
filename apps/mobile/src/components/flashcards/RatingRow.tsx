import { StyleSheet } from 'react-native';

import { Box } from '@/components/ui/Box';
import { Tap } from '@/components/ui/Tap';
import { Text } from '@/components/ui/Text';
import { useAudience } from '@/hooks/useAudience';
import type { ColorName } from '@/theme/tokens';
import { intervalLabel, RATING_LABELS, RATINGS, type Rating } from '@/utils/srs';

const styles = StyleSheet.create({
  rating: { flexBasis: 0 },
});

// Every button has a border, in its own fill when it shows none, so the four keep the same size.
const RATING_COLORS: Record<Rating, { fill: ColorName; pressed: ColorName; border: ColorName; label: ColorName; interval: ColorName }> = {
  again: { fill: 'surface100', pressed: 'surface200', border: 'line', label: 'ink', interval: 'inkMuted' },
  hard: { fill: 'surface100', pressed: 'surface200', border: 'line', label: 'ink', interval: 'inkMuted' },
  good: { fill: 'sun400', pressed: 'accentStrong', border: 'sun400', label: 'onSun', interval: 'onSun' },
  easy: { fill: 'ink', pressed: 'inkMuted', border: 'ink', label: 'onInk', interval: 'onInk' },
};

type RatingRowProps = {
  /** Current interval of the card in days, 0 for a new one. */
  intervalDays: number;
  onRate: (rating: Rating) => void;
};

/**
 * Again, Hard, Good, Easy under a flashcard. Each button says when the card
 * comes back, so colour is never the only signal.
 */
export const RatingRow = ({ intervalDays, onRate }: RatingRowProps) => {
  const { touch } = useAudience();

  return (
    <Box row gap={2}>
      {RATINGS.map((rating) => {
        const palette = RATING_COLORS[rating];
        const interval = intervalLabel(intervalDays, rating);
        return (
          <Tap
            key={rating}
            flex
            center
            py={2}
            bg={palette.fill}
            pressedBg={palette.pressed}
            border={palette.border}
            radius="md"
            style={[styles.rating, { minHeight: touch }]}
            onPress={() => onRate(rating)}
            accessibilityLabel={`${RATING_LABELS[rating]}, comes back in ${interval}`}>
            <Text variant="label" color={palette.label} numberOfLines={1}>
              {RATING_LABELS[rating]}
            </Text>
            <Text variant="caption" color={palette.interval} numberOfLines={1}>
              {interval}
            </Text>
          </Tap>
        );
      })}
    </Box>
  );
};
