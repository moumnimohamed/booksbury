import { useWindowDimensions } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, ZoomIn } from 'react-native-reanimated';

import { Dunkey } from '@/components/mascot/Dunkey';
import { useLearnerName } from '@/hooks/useLearnerName';
import { useSceneProgress } from '@/hooks/useSceneProgress';

import { IntroPageLayout, type OnboardingPageProps } from './IntroPageLayout';

/** Dunkey's head takes this part of the screen width, like a big mascot welcome. */
const HEAD_SHARE = 0.55;
const MAX_HEAD = 260;
/** One bob of the head after it springs in, up and back down, then still. */
const BOB_MS = 2400;
const BOB_HEIGHT = 10;
const TILT_DEG = 4;

/** The first page: Dunkey's big head springs in and bobs once, and he says hello. */
export const WelcomePage = ({ isActive, index, progress }: OnboardingPageProps) => {
  const { width } = useWindowDimensions();
  const learnerName = useLearnerName();
  const scene = useSceneProgress(isActive, BOB_MS, 0);
  const headSize = Math.min(MAX_HEAD, Math.round(width * HEAD_SHARE));

  const bobStyle = useAnimatedStyle(() => {
    const wave = Math.sin(scene.get() * Math.PI * 2);
    return {
      transform: [{ translateY: interpolate(wave, [-1, 1], [BOB_HEIGHT, -BOB_HEIGHT]) }, { rotate: `${wave * TILT_DEG}deg` }],
    };
  });

  return (
    <IntroPageLayout
      isActive={isActive}
      index={index}
      progress={progress}
      title={learnerName ? `Salam ${learnerName}! I'm Dunkey` : "Salam! I'm Dunkey"}
      subtitle="Learning for lazy people. Listen to books, catch words, and let me do the rest."
      picture={
        <Animated.View key={isActive ? 'in' : 'out'} entering={isActive ? ZoomIn.springify() : undefined} style={bobStyle}>
          <Dunkey mood="cheer" size={headSize} />
        </Animated.View>
      }
    />
  );
};
