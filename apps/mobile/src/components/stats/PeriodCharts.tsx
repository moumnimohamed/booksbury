import type { ParseKeys } from 'i18next';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';
import { BarChart, LineChart } from 'react-native-gifted-charts';

import { Box } from '@/components/ui/Box';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { useTheme } from '@/hooks/useTheme';
import { fontFor, space, typography } from '@/theme/tokens';
import { buildBuckets, fillTrend, type DayTotals, type StatsPeriod } from '@/utils/statsSeries';

const styles = StyleSheet.create({
  axisLabel: { fontFamily: fontFor(typography.caption.weight), fontSize: typography.caption.fontSize },
});

const CHART_HEIGHT = 140;
/** Room for the numbers left of the chart. */
const Y_AXIS_WIDTH = 28;
/** Part of each slot the bar fills, the rest is space between bars. */
const BAR_SHARE = 0.6;
/** Cards' inner padding on both sides, so the chart fits inside. */
const CARD_PADDING = space[4] * 2;
/** The year view has 12 points: their dots would crowd the line. */
const MAX_POINTS_WITH_DOTS = 7;

const NO_CHANGE_KEYS = {
  week: 'stats.noChangeWeek',
  month: 'stats.noChangeMonth',
  year: 'stats.noChangeYear',
} as const satisfies Record<StatsPeriod, ParseKeys>;
const CHANGE_KEYS = {
  week: 'stats.changeWeek',
  month: 'stats.changeMonth',
  year: 'stats.changeYear',
} as const satisfies Record<StatsPeriod, ParseKeys>;

type PeriodChartsProps = {
  period: StatsPeriod;
  rows: readonly DayTotals[];
  /** `YYYY-MM-DD`, the learner's local today. */
  today: string;
  /** Cards learning or to review right now, from the phone (the newest count). */
  toRememberNow: number;
  /** Width the charts can use. */
  width: number;
};

/**
 * One period of the Stats screen: the words that became known per day, week
 * or month (yellow bars, a reward), and the words still to remember over the
 * same time (an ink line).
 */
export const PeriodCharts = ({ period, rows, today, toRememberNow, width }: PeriodChartsProps) => {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const buckets = buildBuckets(rows, period, today, i18n.language);
  const knownInPeriod = buckets.reduce((sum, bucket) => sum + bucket.becameKnown, 0);
  const trend = fillTrend(
    buckets.map((bucket) => bucket.toRemember),
    toRememberNow,
  );
  // The last point is now: the phone's count is newer than the day's total on the server.
  trend[trend.length - 1] = toRememberNow;
  const change = trend[trend.length - 1] - trend[0];

  const chartWidth = Math.max(0, width - CARD_PADDING - Y_AXIS_WIDTH);
  const slot = chartWidth / buckets.length;
  const axisText = { ...styles.axisLabel, color: colors.inkMuted };
  const changeLabel = (): string => {
    if (change === 0) return t(NO_CHANGE_KEYS[period]);
    return t(CHANGE_KEYS[period], { change: `${change > 0 ? '+' : '−'}${Math.abs(change)}` });
  };

  return (
    <Box gap={3}>
      <Card gap={3}>
        <Box row align="end" justify="between" gap={3}>
          <Text variant="headline" flex>
            {t('stats.newWordsKnown')}
          </Text>
          <Text variant="title" color="sunText">
            {knownInPeriod}
          </Text>
        </Box>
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
          yAxisLabelWidth={Y_AXIS_WIDTH}
          yAxisThickness={0}
          xAxisThickness={1}
          xAxisColor={colors.line}
          rulesColor={colors.line}
          xAxisLabelTextStyle={axisText}
          yAxisTextStyle={axisText}
          disableScroll
          isAnimated
        />
      </Card>

      <Card gap={3}>
        <Box row align="end" justify="between" gap={3}>
          <Box flex>
            <Text variant="headline">{t('stats.stillToRemember')}</Text>
            <Text variant="caption" color="inkMuted">
              {changeLabel()}
            </Text>
          </Box>
          <Text variant="title">{toRememberNow}</Text>
        </Box>
        <LineChart
          data={trend.map((value, index) => ({ value, label: buckets[index].label }))}
          height={CHART_HEIGHT}
          width={chartWidth}
          adjustToWidth
          initialSpacing={slot / 2}
          endSpacing={slot / 2}
          areaChart
          curved
          color={colors.ink}
          thickness={2}
          startFillColor={colors.ink}
          endFillColor={colors.ink}
          startOpacity={0.12}
          endOpacity={0}
          dataPointsColor={colors.ink}
          hideDataPoints={buckets.length > MAX_POINTS_WITH_DOTS}
          noOfSections={3}
          maxValue={Math.max(3, ...trend)}
          yAxisLabelWidth={Y_AXIS_WIDTH}
          yAxisThickness={0}
          xAxisThickness={1}
          xAxisColor={colors.line}
          rulesColor={colors.line}
          xAxisLabelTextStyle={axisText}
          yAxisTextStyle={axisText}
          disableScroll
        />
      </Card>
    </Box>
  );
};
