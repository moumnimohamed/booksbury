import type { ParseKeys } from 'i18next';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions } from 'react-native';

import { CombinedWeekChart } from '@/components/stats/CombinedWeekChart';
import { Card } from '@/components/ui/Card';
import { space } from '@/theme/tokens';

import { IntroPageLayout, type OnboardingPageProps } from './IntroPageLayout';

/** A sample week: words gained each day, and fewer words left to remember. */
const SAMPLE_BARS = [
  { labelKey: 'onboarding.dayMon', becameKnown: 0 },
  { labelKey: 'onboarding.dayTue', becameKnown: 1 },
  { labelKey: 'onboarding.dayWed', becameKnown: 0 },
  { labelKey: 'onboarding.dayThu', becameKnown: 2 },
  { labelKey: 'onboarding.dayFri', becameKnown: 1 },
  { labelKey: 'onboarding.daySat', becameKnown: 3 },
  { labelKey: 'onboarding.daySun', becameKnown: 2 },
] as const satisfies readonly { labelKey: ParseKeys; becameKnown: number }[];
const SAMPLE_TREND = [12, 11, 11, 9, 8, 6, 5];
/** The page's margins and the card's padding. */
const OUTER_SPACE = space[5] * 2 + space[4] * 2;
const CHART_HEIGHT = 140;

/** The progress chart of Home, with a sample week, its bars growing in each time the page shows. */
export const ProgressPage = ({ isActive, index, progress }: OnboardingPageProps) => {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const bars = SAMPLE_BARS.map((bar) => ({ label: t(bar.labelKey), becameKnown: bar.becameKnown }));
  return (
    <IntroPageLayout
      isActive={isActive}
      index={index}
      progress={progress}
      title={t('onboarding.progressTitle')}
      subtitle={t('onboarding.progressSubtitle')}
      picture={
        <Card gap={3} style={{ width: width - space[5] * 2 }}>
          {/* A new key each time the page shows: the bars grow in again. */}
          <CombinedWeekChart key={isActive ? 'in' : 'out'} bars={bars} trend={SAMPLE_TREND} width={width - OUTER_SPACE} height={CHART_HEIGHT} />
        </Card>
      }
    />
  );
};
