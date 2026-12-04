import { useEffect } from 'react';
import { cancelAnimation, Easing, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';

/**
 * A value that runs once from 0 to 1 over `durationMs` each time its page
 * shows, then stays at 1: the picture plays its little scene and keeps the
 * final frame. Onboarding pictures read their steps from it. With "Reduce
 * motion" on, it stays at `stillAt`, the picture still.
 */
export const useSceneProgress = (isActive: boolean, durationMs: number, stillAt = 1): SharedValue<number> => {
  const isReducedMotion = useReducedMotion();
  const progress = useSharedValue(isReducedMotion ? stillAt : 0);

  useEffect(() => {
    if (!isActive || isReducedMotion) {
      cancelAnimation(progress);
      progress.set(isReducedMotion ? stillAt : 0);
      return;
    }
    progress.set(0);
    progress.set(withTiming(1, { duration: durationMs, easing: Easing.linear }));
    return () => cancelAnimation(progress);
  }, [isActive, isReducedMotion, durationMs, stillAt, progress]);

  return progress;
};
