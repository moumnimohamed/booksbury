import Sparkles from 'lucide-react-native/icons/sparkles';
import type { ReactNode } from 'react';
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

type PicturesPageProps = OnboardingPageProps & {
  /** The list of paid AIs to connect (screens/ConnectAiList), shown under the texts. */
  aiList: ReactNode;
};

/**
 * The last page of the onboarding: who paints the pictures. A real card
 * painted by an AI shows what to expect, then the paid AIs that can be
 * connected (free AIs work without doing anything).
 */
export const PicturesPage = ({ isActive, index, progress, aiList }: PicturesPageProps) => (
  <IntroPageLayout
    isActive={isActive}
    index={index}
    progress={progress}
    title="Who paints your pictures?"
    subtitle="Free AIs work now but are slow. Connect your own AI for fast pictures, paid per image on your account."
    picture={
      <Card row align="center" gap={3} p={3}>
        <Image source={DEMO_PICTURE} style={styles.demoPhoto} resizeMode="cover" accessibilityLabel="A lighthouse on a dune by the sea, painted by an AI" />
        <Box gap={2}>
          <Text variant="headline">Lighthouse</Text>
          <Box row>
            <Tag label="Painted by FLUX.1 schnell" icon={Sparkles} />
          </Box>
        </Box>
      </Card>
    }>
    {aiList}
  </IntroPageLayout>
);
