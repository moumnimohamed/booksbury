import BrainIcon from 'lucide-react-native/icons/brain';
import { useTranslation } from 'react-i18next';
import { Image, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Extrapolation, interpolate, useAnimatedStyle } from 'react-native-reanimated';

import { Box } from '@/components/ui/Box';
import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { Text } from '@/components/ui/Text';
import { useSceneProgress } from '@/hooks/useSceneProgress';
import { radius, space } from '@/theme/tokens';

import { IntroPageLayout, type OnboardingPageProps } from './IntroPageLayout';

const APPLE = require('../../../assets/onboarding/apple.webp');

const styles = StyleSheet.create({
  face: {
    ...StyleSheet.absoluteFill,
    padding: space[3],
    gap: space[2],
    alignItems: 'center',
    justifyContent: 'center',
  },
  photo: { width: '100%', flex: 1, borderRadius: radius.md },
  badge: { position: 'absolute', top: -space[4], right: -space[4] },
});

const CARD_SHARE = 0.62;
const MAX_CARD = 260;
/** The scene, played once: the word alone, then the word with its picture and the badge, which stay. */
const SCENE_MS = 2200;

/**
 * Why every card has a picture: a word on its own fades into the same word
 * with its picture, and Dunkey's brain badge lights up "Remembered".
 */
export const PictureSuperiorityPage = ({ isActive, index, progress }: OnboardingPageProps) => {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  // A word in the language being learned, shown alone and then with its picture.
  const sampleWord = t('onboarding.memorySampleWord');
  const scene = useSceneProgress(isActive, SCENE_MS);
  const side = Math.min(MAX_CARD, Math.round(width * CARD_SHARE));

  // Until 0.55: the word alone. Then it fades into the card with its picture, and the badge pops.
  const wordOnlyStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scene.get(), [0.55, 0.7], [1, 0], Extrapolation.CLAMP),
  }));
  const withPictureStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scene.get(), [0.55, 0.7], [0, 1], Extrapolation.CLAMP),
  }));
  const badgeStyle = useAnimatedStyle(() => {
    const shown = interpolate(scene.get(), [0.75, 0.9], [0, 1], Extrapolation.CLAMP);
    return { opacity: shown, transform: [{ scale: 0.6 + shown * 0.4 }] };
  });

  return (
    <IntroPageLayout
      isActive={isActive}
      index={index}
      progress={progress}
      title={t('onboarding.memoryTitle')}
      subtitle={t('onboarding.memorySubtitle')}
      picture={
        <View>
          <Card p={0} style={{ width: side, height: side }}>
            <Animated.View style={[styles.face, wordOnlyStyle]}>
              <Text variant="cardTerm">{sampleWord}</Text>
              <Text variant="caption" color="inkSubtle">
                {t('onboarding.memoryWordAlone')}
              </Text>
            </Animated.View>
            <Animated.View style={[styles.face, withPictureStyle]}>
              <Image source={APPLE} style={styles.photo} resizeMode="cover" accessibilityIgnoresInvertColors />
              <Text variant="headline">{sampleWord}</Text>
            </Animated.View>
          </Card>
          <Animated.View style={[styles.badge, badgeStyle]}>
            <Box row align="center" gap={1} px={3} py={2} bg="sun400" radius="pill">
              <Icon as={BrainIcon} size={18} color="onSun" />
              <Text variant="label" color="onSun">
                {t('onboarding.memoryRemembered')}
              </Text>
            </Box>
          </Animated.View>
        </View>
      }
    />
  );
};
