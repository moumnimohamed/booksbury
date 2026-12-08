import Sparkles from 'lucide-react-native/icons/sparkles';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, StyleSheet } from 'react-native';

import { Box } from '@/components/ui/Box';
import { Card } from '@/components/ui/Card';
import { Tag } from '@/components/ui/Tag';
import { Text } from '@/components/ui/Text';
import { radius } from '@/theme/tokens';

import { IntroPageLayout, type OnboardingPageProps } from './IntroPageLayout';

const styles = StyleSheet.create({
  demoPhoto: { width: 88, height: 88, borderRadius: radius.md },
});

/** A real picture painted by FLUX.1 schnell with the app's own card prompt (scripts/paint-onboarding-demo.mjs). */
const DEMO_PICTURE = require('../../../assets/onboarding/lighthouse.webp');
const DEMO_PAINTER = 'FLUX.1 schnell';

type PicturesPageProps = OnboardingPageProps & {
  /** The list of paid AIs to connect (screens/ConnectAiList), shown under the texts. */
  aiList: ReactNode;
};

/**
 * The last page of the onboarding: who paints the pictures. A real card
 * painted by an AI shows what to expect, then the paid AIs that can be
 * connected (free AIs work without doing anything).
 */
export const PicturesPage = ({ isActive, index, progress, aiList }: PicturesPageProps) => {
  const { t } = useTranslation();
  return (
    <IntroPageLayout
      isActive={isActive}
      index={index}
      progress={progress}
      title={t('onboarding.picturesTitle')}
      subtitle={t('onboarding.picturesSubtitle')}
      picture={
        <Card row align="center" gap={3} p={3}>
          <Image source={DEMO_PICTURE} style={styles.demoPhoto} resizeMode="cover" accessibilityLabel={t('onboarding.picturesSampleLabel')} />
          <Box gap={2}>
            <Text variant="headline">{t('onboarding.picturesSampleWord')}</Text>
            <Box row>
              <Tag label={t('onboarding.picturesPaintedBy', { ai: DEMO_PAINTER })} icon={Sparkles} />
            </Box>
          </Box>
        </Card>
      }>
      {aiList}
    </IntroPageLayout>
  );
};
