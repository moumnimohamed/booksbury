import { useRouter } from 'expo-router';
import { useWindowDimensions } from 'react-native';

import { Box } from '@/components/ui/Box';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Spinner } from '@/components/ui/Spinner';
import { Text } from '@/components/ui/Text';
import { useDailyStats } from '@/hooks/useDailyStats';
import { useNow } from '@/hooks/useNow';
import { useFlashcardStore } from '@/store/flashcardStore';
import { useLearningStore } from '@/store/learningStore';
import { space } from '@/theme/tokens';
import { learningCounts } from '@/utils/learning';
import { dayKey } from '@/utils/rewards';
import { addDays, buildBuckets, fillTrend } from '@/utils/statsSeries';

import { CombinedWeekChart } from './CombinedWeekChart';

const LOADING_HEIGHT = 120;
/** The page's side margins and the card's padding, so the chart fits inside. */
const OUTER_SPACE = space[4] * 2 + space[4] * 2;

/**
 * This week on Home, in one chart: the new words known each day and the
 * words still to remember. "See more" opens the Progress screen.
 */
export const WeekProgressCard = () => {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const now = useNow();
  const today = dayKey(now);
  const cards = useFlashcardStore((state) => state.cards);
  const progress = useLearningStore((state) => state.progress);
  // The week, plus earlier days so the line knows where it started.
  const { dailyRows, statsError } = useDailyStats(addDays(today, -30));

  const counts = learningCounts(cards, progress);
  const toRememberNow = counts.learning + counts.toReview;
  const buckets = buildBuckets(dailyRows ?? [], 'week', today);
  const trend = fillTrend(
    buckets.map((bucket) => bucket.toRemember),
    toRememberNow,
  );
  // Today's point is the phone's count, newer than the server's total.
  trend[trend.length - 1] = toRememberNow;

  const renderBody = (): React.ReactElement => {
    if (statsError) {
      return (
        <Text variant="caption" color="inkMuted">
          {statsError}
        </Text>
      );
    }
    if (!dailyRows) {
      return (
        <Box center style={{ height: LOADING_HEIGHT }}>
          <Spinner />
        </Box>
      );
    }
    if (dailyRows.length === 0) {
      return <Text color="inkMuted">Swipe a few cards in Study and your week shows up here.</Text>;
    }
    return <CombinedWeekChart bars={buckets} trend={trend} width={width - OUTER_SPACE} />;
  };

  return (
    <Card gap={3}>
      <Box row align="center" justify="between" gap={3}>
        <Text variant="headline" accessibilityRole="header">
          This week
        </Text>
        <Button variant="ghost" size="sm" label="See more" onPress={() => router.navigate('/stats')} />
      </Box>
      {renderBody()}
    </Card>
  );
};
