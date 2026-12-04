import { useRouter } from 'expo-router';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { BarChart } from 'react-native-gifted-charts';

import { Box } from '@/components/ui/Box';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Spinner } from '@/components/ui/Spinner';
import { Text } from '@/components/ui/Text';
import { useDailyStats } from '@/hooks/useDailyStats';
import { useNow } from '@/hooks/useNow';
import { useTheme } from '@/hooks/useTheme';
import { useFlashcardStore } from '@/store/flashcardStore';
import { useLearningStore } from '@/store/learningStore';
import { fontFor, radius, space, typography } from '@/theme/tokens';
import { learningCounts } from '@/utils/learning';
import { dayKey } from '@/utils/rewards';
import { addDays, buildBuckets, fillTrend } from '@/utils/statsSeries';

const styles = StyleSheet.create({
  axisLabel: { fontFamily: fontFor(typography.caption.weight), fontSize: typography.caption.fontSize },
  barKey: { width: 10, height: 10, borderRadius: radius.sm / 4 },
  lineKey: { width: 14, height: 2, borderRadius: 1 },
});

const CHART_HEIGHT = 120;
/** Room for the numbers on each side of the chart. */
const AXIS_WIDTH = 24;
/** Part of each day's slot the bar fills. */
const BAR_SHARE = 0.5;
/** The page's side margins and the card's padding, so the chart fits inside. */
const OUTER_SPACE = space[4] * 2 + space[4] * 2;

/**
 * This week on Home, in one chart: the new words known each day (yellow
 * bars, a reward) and the words still to remember (an ink line on its own
 * scale, right). "See more" opens the Progress screen.
 */
export const WeekProgressCard = () => {
  const router = useRouter();
  const { colors } = useTheme();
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
  const knownThisWeek = buckets.reduce((sum, bucket) => sum + bucket.becameKnown, 0);
  const trend = fillTrend(
    buckets.map((bucket) => bucket.toRemember),
    toRememberNow,
  );
  // Today's point is the phone's count, newer than the server's total.
  trend[trend.length - 1] = toRememberNow;

  const chartWidth = Math.max(0, width - OUTER_SPACE - AXIS_WIDTH * 2);
  const slot = chartWidth / buckets.length;
  const axisText = { ...styles.axisLabel, color: colors.inkMuted };
  const isEmpty = dailyRows !== null && dailyRows.length === 0;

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
        <Box center style={{ height: CHART_HEIGHT }}>
          <Spinner />
        </Box>
      );
    }
    if (isEmpty) {
      return <Text color="inkMuted">Swipe a few cards in Study and your week shows up here.</Text>;
    }
    return (
      <>
        <BarChart
          data={buckets.map((bucket) => ({ value: bucket.becameKnown, label: bucket.label }))}
          height={CHART_HEIGHT}
          width={chartWidth}
          barWidth={slot * BAR_SHARE}
          spacing={slot * (1 - BAR_SHARE)}
          initialSpacing={(slot * (1 - BAR_SHARE)) / 2}
          endSpacing={0}
          frontColor={colors.sun400}
          barBorderTopLeftRadius={4}
          barBorderTopRightRadius={4}
          noOfSections={3}
          maxValue={Math.max(3, ...buckets.map((bucket) => bucket.becameKnown))}
          yAxisLabelWidth={AXIS_WIDTH}
          yAxisThickness={0}
          xAxisThickness={1}
          xAxisColor={colors.line}
          rulesColor={colors.line}
          xAxisLabelTextStyle={axisText}
          yAxisTextStyle={axisText}
          showLine
          lineData={trend.map((value) => ({ value }))}
          lineConfig={{
            isSecondary: true,
            color: colors.ink,
            thickness: 2,
            curved: true,
            dataPointsColor: colors.ink,
            dataPointsRadius: 3,
            initialSpacing: slot / 2,
            spacing: slot,
          }}
          secondaryYAxis={{
            maxValue: Math.max(3, ...trend),
            noOfSections: 3,
            yAxisThickness: 0,
            yAxisLabelWidth: AXIS_WIDTH,
            yAxisTextStyle: axisText,
          }}
          disableScroll
          isAnimated
        />
        <Box row wrap gap={4}>
          <Box row align="center" gap={2}>
            <View style={[styles.barKey, { backgroundColor: colors.sun400 }]} />
            <Text variant="caption" color="inkMuted">
              {`New words known (${knownThisWeek})`}
            </Text>
          </Box>
          <Box row align="center" gap={2}>
            <View style={[styles.lineKey, { backgroundColor: colors.ink }]} />
            <Text variant="caption" color="inkMuted">
              {`Still to remember (${toRememberNow})`}
            </Text>
          </Box>
        </Box>
      </>
    );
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
