import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { BarChart } from 'react-native-gifted-charts';

import { Box } from '@/components/ui/Box';
import { Text } from '@/components/ui/Text';
import { useTheme } from '@/hooks/useTheme';
import { fontFor, radius, typography } from '@/theme/tokens';

const styles = StyleSheet.create({
  axisLabel: {
    fontFamily: fontFor(typography.caption.weight),
    fontSize: typography.caption.fontSize,
  },
  barKey: { width: 10, height: 10, borderRadius: radius.sm / 4 },
  lineKey: { width: 14, height: 2, borderRadius: 1 },
});

const DEFAULT_HEIGHT = 120;
/** Room for the numbers on each side of the chart. */
const AXIS_WIDTH = 24;
/** Part of each day's slot the bar fills. */
const BAR_SHARE = 0.5;

export type WeekBar = { label: string; becameKnown: number };

type CombinedWeekChartProps = {
  /** One bar per day: the words that became known. */
  bars: readonly WeekBar[];
  /** One point per day: the words still to remember. */
  trend: readonly number[];
  /** Width of the whole chart, both axes included. */
  width: number;
  height?: number;
};

/**
 * A week in one chart: the new words known each day (yellow bars, a reward,
 * left scale) and the words still to remember (an ink line, right scale),
 * with its legend. Used on Home with real data and in the onboarding with
 * sample data.
 */
export const CombinedWeekChart = ({ bars, trend, width, height = DEFAULT_HEIGHT }: CombinedWeekChartProps) => {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const chartWidth = Math.max(0, width - AXIS_WIDTH * 2);
  const slot = chartWidth / Math.max(1, bars.length);
  const axisText = { ...styles.axisLabel, color: colors.inkMuted };
  const knownTotal = bars.reduce((sum, bar) => sum + bar.becameKnown, 0);
  const toRememberNow = trend.at(-1) ?? 0;

  return (
    <Box gap={3}>
      <BarChart
        data={bars.map((bar) => ({ value: bar.becameKnown, label: bar.label }))}
        height={height}
        width={chartWidth}
        barWidth={slot * BAR_SHARE}
        spacing={slot * (1 - BAR_SHARE)}
        initialSpacing={(slot * (1 - BAR_SHARE)) / 2}
        endSpacing={0}
        frontColor={colors.sun400}
        barBorderTopLeftRadius={4}
        barBorderTopRightRadius={4}
        noOfSections={3}
        maxValue={Math.max(3, ...bars.map((bar) => bar.becameKnown))}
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
            {t('stats.newWordsKnownTotal', { total: knownTotal })}
          </Text>
        </Box>
        <Box row align="center" gap={2}>
          <View style={[styles.lineKey, { backgroundColor: colors.ink }]} />
          <Text variant="caption" color="inkMuted">
            {t('stats.stillToRememberTotal', { total: toRememberNow })}
          </Text>
        </Box>
      </Box>
    </Box>
  );
};
