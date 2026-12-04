import { useWindowDimensions } from 'react-native';

import { CombinedWeekChart } from '@/components/stats/CombinedWeekChart';
import { Card } from '@/components/ui/Card';
import { space } from '@/theme/tokens';

import { IntroPageLayout, type OnboardingPageProps } from './IntroPageLayout';

/** A sample week: words gained each day, and fewer words left to remember. */
const SAMPLE_BARS = [
  { label: 'Mon', becameKnown: 0 },
  { label: 'Tue', becameKnown: 1 },
  { label: 'Wed', becameKnown: 0 },
  { label: 'Thu', becameKnown: 2 },
  { label: 'Fri', becameKnown: 1 },
  { label: 'Sat', becameKnown: 3 },
  { label: 'Sun', becameKnown: 2 },
];
const SAMPLE_TREND = [12, 11, 11, 9, 8, 6, 5];
/** The page's margins and the card's padding. */
const OUTER_SPACE = space[5] * 2 + space[4] * 2;
const CHART_HEIGHT = 140;

/** The progress chart of Home, with a sample week, its bars growing in each time the page shows. */
export const ProgressPage = ({ isActive, index, progress }: OnboardingPageProps) => {
  const { width } = useWindowDimensions();
  return (
    <IntroPageLayout
      isActive={isActive}
      index={index}
      progress={progress}
      title="Watch yourself grow"
      subtitle="Every swipe counts. See the words you gained each week, month and year."
      picture={
        <Card gap={3} style={{ width: width - space[5] * 2 }}>
          {/* A new key each time the page shows: the bars grow in again. */}
          <CombinedWeekChart key={isActive ? 'in' : 'out'} bars={SAMPLE_BARS} trend={SAMPLE_TREND} width={width - OUTER_SPACE} height={CHART_HEIGHT} />
        </Card>
      }
    />
  );
};
