import { useTranslation } from 'react-i18next';
import { useWindowDimensions } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';

import { DonkeyMascot } from '@/components/mascot/DonkeyMascot';
import { useLearnerName } from '@/hooks/useLearnerName';

import { IntroPageLayout, type OnboardingPageProps } from './IntroPageLayout';

/** The donkey's frame: 280 px, or less on a narrow phone. He fills about three quarters of it. */
const DONKEY_SIZE = 280;
const DONKEY_SHARE = 0.7;

/**
 * The first page: Dunkey springs in and says hello. He is alive here: he
 * turns his head to the side the phone leans to, and blinks.
 */
export const WelcomePage = ({ isActive, index, progress }: OnboardingPageProps) => {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const learnerName = useLearnerName();
  const donkeySize = Math.min(DONKEY_SIZE, Math.round(width * DONKEY_SHARE));

  return (
    <IntroPageLayout
      isActive={isActive}
      index={index}
      progress={progress}
      title={learnerName ? t('onboarding.welcomeTitleNamed', { name: learnerName }) : t('onboarding.welcomeTitle')}
      subtitle={t('onboarding.welcomeSubtitle')}
      picture={
        <Animated.View
          key={isActive ? 'in' : 'out'}
          entering={isActive ? ZoomIn.springify() : undefined}
          accessible
          accessibilityRole="image"
          accessibilityLabel={t('mascot.moodHappy')}>
          <DonkeyMascot mood="happy" size={donkeySize} />
        </Animated.View>
      }
    />
  );
};
