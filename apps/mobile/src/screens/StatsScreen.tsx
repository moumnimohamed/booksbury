import { useRouter } from 'expo-router';
import type { ParseKeys } from 'i18next';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, useWindowDimensions } from 'react-native';
import { Carousel, type CarouselRef } from 'react-native-reanimated-carousel';

import { PeriodCharts } from '@/components/stats/PeriodCharts';
import { Dunkey } from '@/components/mascot/Dunkey';
import { Box } from '@/components/ui/Box';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Screen } from '@/components/ui/Screen';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Spinner } from '@/components/ui/Spinner';
import { Text } from '@/components/ui/Text';
import { useBottomSpace } from '@/hooks/useBottomSpace';
import { useDailyStats } from '@/hooks/useDailyStats';
import { useNow } from '@/hooks/useNow';
import { useFlashcardStore } from '@/store/flashcardStore';
import { useLearningStore } from '@/store/learningStore';
import { space } from '@/theme/tokens';
import { learningCounts, wordsGained } from '@/utils/learning';
import { dayKey } from '@/utils/rewards';
import { firstStatsDay, type StatsPeriod } from '@/utils/statsSeries';

const styles = StyleSheet.create({
  content: { gap: space[4], paddingHorizontal: space[4], paddingTop: space[2] },
});

const PERIODS = [
  { key: 'week', labelKey: 'stats.periodWeek' },
  { key: 'month', labelKey: 'stats.periodMonth' },
  { key: 'year', labelKey: 'stats.periodYear' },
] as const satisfies readonly { key: StatsPeriod; labelKey: ParseKeys }[];
/** Height of one period's two chart cards, the pager's height. */
const PAGER_HEIGHT = 520;
const WORD_CARD_WIDTH = 168;
const WORD_STRIP_HEIGHT = 112;
const WORDS_IN_STRIP = 10;

type CountBoxProps = { value: number; label: string; isReward?: boolean };

const CountBox = ({ value, label, isReward = false }: CountBoxProps) => (
  <Box flex center py={3} bg="surface100" radius="lg">
    <Text variant="title" color={isReward ? 'sunText' : 'ink'}>
      {value}
    </Text>
    <Text variant="caption" color="inkMuted" align="center">
      {label}
    </Text>
  </Box>
);

/**
 * Progress of the swipe review: totals by status, then per week, month or
 * year the new words known and the words still to remember. Swipe between
 * the periods or pick one above. The latest words gained close the page.
 */
export const StatsScreen = () => {
  const { t } = useTranslation();
  const router = useRouter();
  const bottomSpace = useBottomSpace();
  const { width } = useWindowDimensions();
  const now = useNow();
  const cards = useFlashcardStore((state) => state.cards);
  const progress = useLearningStore((state) => state.progress);
  const pagerRef = useRef<CarouselRef>(null);
  const [period, setPeriod] = useState<StatsPeriod>('week');
  const today = dayKey(now);
  const { dailyRows, statsError } = useDailyStats(firstStatsDay(today));
  const counts = learningCounts(cards, progress);
  const toRememberNow = counts.learning + counts.toReview;
  const latestGained = wordsGained(cards, progress).slice(0, WORDS_IN_STRIP);
  const contentWidth = width - space[4] * 2;
  const periodOptions = PERIODS.map((item) => ({ key: item.key, label: t(item.labelKey) }));

  const handlePickPeriod = (next: StatsPeriod): void => {
    setPeriod(next);
    pagerRef.current?.scrollTo({ index: PERIODS.findIndex((item) => item.key === next), animated: true });
  };

  const renderCharts = (): React.ReactElement => {
    if (statsError) {
      return (
        <Card gap={2} align="center">
          <Text color="inkMuted" align="center">
            {statsError}
          </Text>
        </Card>
      );
    }
    if (!dailyRows) {
      return (
        <Box center py={7}>
          <Spinner />
        </Box>
      );
    }
    if (dailyRows.length === 0) {
      return (
        <Card gap={3} align="center">
          <Dunkey mood="neutral" />
          <Text color="inkMuted" align="center">
            {t('stats.empty')}
          </Text>
          <Button variant="primary" label={t('stats.studyNow')} onPress={() => router.navigate('/study')} />
        </Card>
      );
    }
    return (
      <Carousel
        ref={pagerRef}
        data={[...PERIODS]}
        itemSize={contentWidth}
        style={{ width: contentWidth, height: PAGER_HEIGHT }}
        loop={false}
        onSnapToItem={(index) => setPeriod(PERIODS[index].key)}
        renderItem={({ item }) => <PeriodCharts period={item.key} rows={dailyRows} today={today} toRememberNow={toRememberNow} width={contentWidth} />}
      />
    );
  };

  return (
    <Screen header={<ScreenHeader leading="back" title={t('stats.title')} />} safeBottom={false}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.content, { paddingBottom: bottomSpace + space[4] }]}>
        <Box row gap={2}>
          <CountBox value={counts.known} label={t('stats.countKnown', { count: counts.known })} isReward />
          <CountBox value={counts.learning} label={t('stats.countLearning')} />
          <CountBox value={counts.toReview} label={t('stats.countToReview')} />
          <CountBox value={counts.total} label={t('stats.countCards', { count: counts.total })} />
        </Box>

        <SegmentedControl options={periodOptions} value={period} onChange={handlePickPeriod} />
        {renderCharts()}

        <Box gap={2}>
          <Box row align="center" justify="between">
            <Text variant="headline" accessibilityRole="header">
              {t('study.wordsGainedTitle')}
            </Text>
            <Button variant="ghost" size="sm" label={t('common.seeAll')} onPress={() => router.navigate('/words-gained')} />
          </Box>
          {latestGained.length > 0 ? (
            <Carousel
              data={latestGained}
              itemSize={WORD_CARD_WIDTH + space[3]}
              style={{ width: contentWidth, height: WORD_STRIP_HEIGHT }}
              loop={false}
              renderItem={({ item }) => (
                <Box bg="sun100" radius="lg" p={3} gap={1} style={{ width: WORD_CARD_WIDTH, height: WORD_STRIP_HEIGHT }}>
                  <Text variant="headline" numberOfLines={3}>
                    {item.text}
                  </Text>
                </Box>
              )}
            />
          ) : (
            <Text color="inkMuted">{t('stats.gainedEmpty')}</Text>
          )}
        </Box>
      </ScrollView>
    </Screen>
  );
};
