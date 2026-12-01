import { forwardRef, useImperativeHandle, useRef, useState, type ReactNode } from 'react';
import { Animated, PanResponder, Pressable, useWindowDimensions } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { useTheme } from '@/theme';

export type SwipeCardHandle = {
  /** Throws the card off screen, as if swiped. Used by the buttons under the card. */
  swipe: (known: boolean) => void;
};

type SwipeCardProps = {
  front: ReactNode;
  back: ReactNode;
  /** Called once the card has left the screen. Right means known. */
  onSwiped: (known: boolean) => void;
};

/** Share of the screen width a drag must pass to count as a swipe. */
const SWIPE_RATIO = 0.28;
/** A quick flick counts even when short (points per millisecond). */
const FLICK_VELOCITY = 0.8;
const OUT_MS = 220;

/**
 * A study card in the style of Quizlet: tap to flip it, swipe right when you
 * know it, left when you are still learning it. Built on React Native's own
 * PanResponder and Animated. The flip runs on the native thread.
 */
export const SwipeCard = forwardRef<SwipeCardHandle, SwipeCardProps>(function SwipeCard({ front, back, onSwiped }, ref) {
  const { colors, radius, shadows, spacing } = useTheme();
  const { width } = useWindowDimensions();
  const pan = useRef(new Animated.ValueXY()).current;
  const flip = useRef(new Animated.Value(0)).current;
  const [flipped, setFlipped] = useState(false);
  const leaving = useRef(false);

  const throwOut = (known: boolean, velocityX = 0): void => {
    if (leaving.current) return;
    leaving.current = true;
    Animated.timing(pan, {
      toValue: { x: (known ? 1 : -1) * width * 1.5, y: 0 },
      duration: Math.max(120, OUT_MS - Math.abs(velocityX) * 40),
      // The drag drives this value from JavaScript, so its animations must too.
      useNativeDriver: false,
    }).start(() => onSwiped(known));
  };

  useImperativeHandle(ref, () => ({ swipe: (known) => throwOut(known) }));

  const responder = useRef(
    PanResponder.create({
      // Only a horizontal drag takes over, so a tap still flips the card.
      onMoveShouldSetPanResponder: (_event, gesture) => Math.abs(gesture.dx) > 8 && Math.abs(gesture.dx) > Math.abs(gesture.dy),
      onPanResponderMove: Animated.event([null, { dx: pan.x, dy: pan.y }], { useNativeDriver: false }),
      onPanResponderRelease: (_event, gesture) => {
        const far = Math.abs(gesture.dx) > width * SWIPE_RATIO;
        const flick = Math.abs(gesture.vx) > FLICK_VELOCITY && Math.abs(gesture.dx) > 30;
        if (far || flick) {
          throwOut(gesture.dx > 0, gesture.vx);
        } else {
          Animated.spring(pan, { toValue: { x: 0, y: 0 }, friction: 6, useNativeDriver: false }).start();
        }
      },
      onPanResponderTerminate: () => {
        Animated.spring(pan, { toValue: { x: 0, y: 0 }, friction: 6, useNativeDriver: false }).start();
      },
    }),
  ).current;

  const toggleFlip = (): void => {
    Animated.spring(flip, { toValue: flipped ? 0 : 1, friction: 8, tension: 60, useNativeDriver: true }).start();
    setFlipped((value) => !value);
  };

  const rotate = pan.x.interpolate({ inputRange: [-width, 0, width], outputRange: ['-14deg', '0deg', '14deg'] });
  const knowOpacity = pan.x.interpolate({ inputRange: [0, width * SWIPE_RATIO], outputRange: [0, 1], extrapolate: 'clamp' });
  const learnOpacity = pan.x.interpolate({ inputRange: [-width * SWIPE_RATIO, 0], outputRange: [1, 0], extrapolate: 'clamp' });
  const frontTurn = flip.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] });
  const backTurn = flip.interpolate({ inputRange: [0, 1], outputRange: ['180deg', '360deg'] });

  const face = {
    position: 'absolute' as const,
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: radius.lg,
    backgroundColor: colors.elevated,
    padding: spacing.xl,
    backfaceVisibility: 'hidden' as const,
  };

  const stamp = (label: string, color: string, side: 'left' | 'right', opacity: Animated.AnimatedInterpolation<number>) => (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: spacing.xl,
        [side]: spacing.xl,
        opacity,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.xs,
        borderRadius: radius.sm,
        borderWidth: 3,
        borderColor: color,
        transform: [{ rotate: side === 'left' ? '-12deg' : '12deg' }],
      }}>
      <AppText variant="label" style={{ color, fontSize: 18, lineHeight: 24 }}>
        {label}
      </AppText>
    </Animated.View>
  );

  return (
    <Animated.View
      {...responder.panHandlers}
      style={[
        { flex: 1, transform: [{ translateX: pan.x }, { translateY: pan.y }, { rotate }] },
        { borderRadius: radius.lg },
        shadows.floating,
      ]}>
      <Pressable
        onPress={toggleFlip}
        accessibilityRole="button"
        accessibilityHint={flipped ? 'Shows the passage again' : 'Shows where the passage comes from'}
        style={{ flex: 1 }}>
        <Animated.View style={[face, { transform: [{ perspective: 1200 }, { rotateY: frontTurn }] }]}>{front}</Animated.View>
        <Animated.View style={[face, { transform: [{ perspective: 1200 }, { rotateY: backTurn }] }]}>{back}</Animated.View>
      </Pressable>
      {stamp('KNOW IT', colors.success, 'left', knowOpacity)}
      {stamp('STILL LEARNING', colors.accent, 'right', learnOpacity)}
    </Animated.View>
  );
});
