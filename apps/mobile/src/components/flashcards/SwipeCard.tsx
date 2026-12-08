import { useImperativeHandle, type Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { Extrapolation, interpolate, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { Box } from '@/components/ui/Box';
import { Text } from '@/components/ui/Text';
import { haptics } from '@/services/haptics/haptics';
import { space } from '@/theme/tokens';
import type { Flashcard } from '@/types/flashcard';
import type { SwipeResult } from '@/utils/learning';

import { ReviewCard } from './ReviewCard';

const styles = StyleSheet.create({
  card: { flex: 1 },
  stamp: { position: 'absolute', top: space[5] },
  stampRight: { left: space[5], transform: [{ rotate: '-12deg' }] },
  stampLeft: { right: space[5], transform: [{ rotate: '12deg' }] },
  next: { ...StyleSheet.absoluteFill, transform: [{ scale: 0.95 }, { translateY: space[3] }] },
});

/** Part of the screen width past which a released card is swiped. */
const SWIPE_THRESHOLD = 0.3;
/** A flick this fast (points per second) swipes the card even before the threshold. */
const FLICK_VELOCITY = 900;
/** Tilt of the card at one screen width of travel, in degrees. */
const MAX_TILT = 12;
/** The card only follows a horizontal drag: a tap still flips it. */
const ACTIVE_OFFSET_X = 12;
const FLY_OUT_MS = 220;
/** The vertical drag is damped, so the card feels held at the bottom. */
const VERTICAL_DAMPING = 0.2;

export type SwipeCardHandle = {
  /** Swipes the card away as if dragged: the buttons under the deck use it. */
  swipe: (result: SwipeResult) => void;
};

type SwipeCardProps = {
  card: Flashcard;
  isFlipped: boolean;
  onFlip: () => void;
  onSwiped: (result: SwipeResult) => void;
  ref?: Ref<SwipeCardHandle>;
};

/**
 * The top card of the swipe review. Drag right for "I remember", left for
 * "not yet". It tilts while dragged and a stamp says which way it goes.
 * Released before the threshold, it springs back. Past it (or flicked), it
 * flies off and `onSwiped` reports the result.
 */
export const SwipeCard = ({ card, isFlipped, onFlip, onSwiped, ref }: SwipeCardProps) => {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const threshold = width * SWIPE_THRESHOLD;
  const offscreen = width * 1.5;
  // Crossing the line where a release swipes the card gives one tick, like a detent.
  const isPastLine = useSharedValue(false);
  const handlePastLine = (): void => haptics.selection();
  const handleCommit = (): void => haptics.tap();

  const flyOut = (result: SwipeResult): void => {
    'worklet';
    const direction = result === 'right' ? 1 : -1;
    translateX.set(
      withTiming(direction * offscreen, { duration: FLY_OUT_MS }, (isFinished) => {
        if (isFinished) scheduleOnRN(onSwiped, result);
      }),
    );
  };

  useImperativeHandle(ref, () => ({
    swipe: (result) => {
      haptics.tap();
      flyOut(result);
    },
  }));

  const pan = usePanGesture({
    activeOffsetX: [-ACTIVE_OFFSET_X, ACTIVE_OFFSET_X],
    onUpdate: (event) => {
      'worklet';
      translateX.set(event.translationX);
      translateY.set(event.translationY * VERTICAL_DAMPING);
      const isPast = Math.abs(event.translationX) > threshold;
      if (isPast !== isPastLine.get()) {
        isPastLine.set(isPast);
        if (isPast) scheduleOnRN(handlePastLine);
      }
    },
    onDeactivate: (event) => {
      'worklet';
      isPastLine.set(false);
      const isPastThreshold = Math.abs(event.translationX) > threshold || Math.abs(event.velocityX) > FLICK_VELOCITY;
      if (isPastThreshold) {
        scheduleOnRN(handleCommit);
        flyOut(event.translationX + event.velocityX * 0.1 > 0 ? 'right' : 'left');
        return;
      }
      translateX.set(withSpring(0));
      translateY.set(withSpring(0));
    },
  });

  const cardStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.get() },
      { translateY: translateY.get() },
      { rotate: `${interpolate(translateX.get(), [-width, 0, width], [-MAX_TILT, 0, MAX_TILT])}deg` },
    ],
  }));
  const rememberStyle = useAnimatedStyle(() => ({ opacity: interpolate(translateX.get(), [0, threshold], [0, 1], Extrapolation.CLAMP) }));
  const notYetStyle = useAnimatedStyle(() => ({ opacity: interpolate(translateX.get(), [-threshold, 0], [1, 0], Extrapolation.CLAMP) }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[styles.card, cardStyle]}>
        <ReviewCard card={card} isFlipped={isFlipped} onFlip={onFlip} />
        {/* Yellow is the reward: remembering a word. "Not yet" stays ink, Dunkey never shames. */}
        <Animated.View pointerEvents="none" style={[styles.stamp, styles.stampRight, rememberStyle]}>
          <Box bg="sun400" radius="sm" px={3} py={1}>
            <Text variant="title" color="onSun">
              {t('study.remember')}
            </Text>
          </Box>
        </Animated.View>
        <Animated.View pointerEvents="none" style={[styles.stamp, styles.stampLeft, notYetStyle]}>
          <Box bg="ink" radius="sm" px={3} py={1}>
            <Text variant="title" color="onInk">
              {t('study.notYet')}
            </Text>
          </Box>
        </Animated.View>
      </Animated.View>
    </GestureDetector>
  );
};

type NextCardProps = { card: Flashcard };

/** The card waiting behind the top one, a little smaller. Not interactive. */
export const NextCard = ({ card }: NextCardProps) => (
  <View pointerEvents="none" style={styles.next} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
    <ReviewCard card={card} isFlipped={false} onFlip={() => undefined} />
  </View>
);
