import ArrowRight from 'lucide-react-native/icons/arrow-right';
import { useRef, useState, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, { Extrapolation, interpolate, useAnimatedReaction, useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { Carousel, type CarouselRef } from 'react-native-reanimated-carousel';
import { scheduleOnRN } from 'react-native-worklets';

import { Box } from '@/components/ui/Box';
import { Icon } from '@/components/ui/Icon';
import { Tap } from '@/components/ui/Tap';
import { Text } from '@/components/ui/Text';
import { useTheme } from '@/hooks/useTheme';
import { haptics } from '@/services/haptics/haptics';
import { radius, space } from '@/theme/tokens';

import type { OnboardingPageProps } from './IntroPageLayout';

const styles = StyleSheet.create({
  pager: { flex: 1, marginTop: space[4] },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space[5],
    paddingBottom: space[4],
    paddingTop: space[2],
  },
  dots: { flexDirection: 'row', flexShrink: 1, gap: space[2] },
  dot: { height: 8, borderRadius: radius.pill },
  next: { height: 56, borderRadius: radius.pill, overflow: 'hidden' },
  nextFace: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
});

const DOT = 8;
const ACTIVE_DOT = 24;
const ROUND_BUTTON = 56;
const WIDE_BUTTON = 168;
/** A horizontal drag this long turns the page: shorter vertical drags still scroll a page's own list. */
const SWIPE_OFFSET = 12;

/** What each page gets: its place in the pager, and a way to move on by itself. */
export type PagerPageProps = OnboardingPageProps & { goNext: () => void };

export type PagerPage = { key: string; render: (page: PagerPageProps) => ReactElement };

type DotProps = { index: number; progress: SharedValue<number> };

/** A page dot: it stretches as its page slides in, so the step is not told by colour alone. */
const PageDot = ({ index, progress }: DotProps) => {
  const { colors } = useTheme();
  const dotStyle = useAnimatedStyle(() => {
    const closeness = interpolate(Math.abs(progress.get() - index), [0, 1], [1, 0], Extrapolation.CLAMP);
    return { width: DOT + (ACTIVE_DOT - DOT) * closeness, opacity: 0.35 + closeness * 0.65 };
  });
  return <Animated.View style={[styles.dot, { backgroundColor: colors.ink }, dotStyle]} />;
};

type OnboardingPagerProps = {
  pages: readonly PagerPage[];
  /** The page to open on: the onboarding resumes there after a restart. */
  initialIndex?: number;
  /** A page starts to show (from the middle of the swipe). */
  onPageChange?: (index: number) => void;
  /** The last page's "Get started". */
  onFinish: () => void;
};

/**
 * The whole first launch in one book of pages, swiped or turned with the
 * round yellow arrow, with a haptic tick on every page turn. The dots stretch with the swipe, the pages' content
 * moves with it (IntroPageLayout), and the arrow widens into "Get started"
 * on the last page. Built on react-native-reanimated-carousel, after the
 * look of github.com/areasflavio/react-native-onboarding-screens.
 */
export const OnboardingPager = ({ pages, initialIndex = 0, onPageChange, onFinish }: OnboardingPagerProps) => {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const pagerRef = useRef<CarouselRef>(null);
  const progress = useSharedValue(initialIndex);
  const [pageIndex, setPageIndex] = useState(initialIndex);
  const [pagerSize, setPagerSize] = useState<{ width: number; height: number } | null>(null);
  const lastPage = pages.length - 1;
  const isLastPage = pageIndex === lastPage;

  const handleLayout = (event: LayoutChangeEvent): void => {
    const { width, height } = event.nativeEvent.layout;
    setPagerSize((current) => (current && current.width === width && current.height === height ? current : { width, height }));
  };

  const goNext = (): void => pagerRef.current?.next();

  const handleNext = (): void => {
    if (!isLastPage) return goNext();
    haptics.success();
    onFinish();
  };

  const handlePageChange = (index: number): void => {
    setPageIndex(index);
    haptics.selection();
    onPageChange?.(index);
  };

  // A page counts as shown from the middle of the swipe, not when the swipe settles:
  // its entrance then plays while it slides in, instead of after it is already on screen.
  useAnimatedReaction(
    () => Math.min(lastPage, Math.max(0, Math.round(progress.get()))),
    (current, previous) => {
      if (previous !== null && current !== previous) scheduleOnRN(handlePageChange, current);
    },
  );

  const nextStyle = useAnimatedStyle(() => ({
    width: interpolate(progress.get(), [lastPage - 1, lastPage], [ROUND_BUTTON, WIDE_BUTTON], Extrapolation.CLAMP),
  }));
  const arrowStyle = useAnimatedStyle(() => ({ opacity: interpolate(progress.get(), [lastPage - 0.6, lastPage], [1, 0], Extrapolation.CLAMP) }));
  const labelStyle = useAnimatedStyle(() => ({ opacity: interpolate(progress.get(), [lastPage - 0.4, lastPage], [0, 1], Extrapolation.CLAMP) }));

  return (
    <>
      <View style={styles.pager} onLayout={handleLayout}>
        {!!pagerSize && (
          <Carousel
            ref={pagerRef}
            data={[...pages]}
            itemSize={pagerSize.width}
            style={{ width: pagerSize.width, height: pagerSize.height }}
            loop={false}
            defaultIndex={initialIndex}
            progress={progress}
            onConfigurePanGesture={(gesture) => {
              gesture.activeOffsetX([-SWIPE_OFFSET, SWIPE_OFFSET]).failOffsetY([-SWIPE_OFFSET, SWIPE_OFFSET]);
            }}
            renderItem={({ item, index }) => (
              // Each page gets the full size of the pager, so its picture has room to show.
              <View style={{ width: pagerSize.width, height: pagerSize.height }}>
                {item.render({ isActive: index === pageIndex, index, progress, goNext })}
              </View>
            )}
          />
        )}
      </View>
      <View style={styles.footer}>
        <View style={styles.dots} accessible accessibilityLabel={t('onboarding.pageOf', { page: pageIndex + 1, count: pages.length })}>
          {pages.map((page, index) => (
            <PageDot key={page.key} index={index} progress={progress} />
          ))}
        </View>
        <Animated.View style={nextStyle}>
          <Tap
            onPress={handleNext}
            style={[styles.next, { backgroundColor: colors.sun400 }]}
            accessibilityRole="button"
            accessibilityLabel={isLastPage ? t('onboarding.getStarted') : t('onboarding.nextPage')}>
            <Animated.View style={[styles.nextFace, arrowStyle]}>
              <Icon as={ArrowRight} color="onSun" />
            </Animated.View>
            <Animated.View style={[styles.nextFace, labelStyle]}>
              <Box row align="center" gap={2}>
                <Text variant="label" color="onSun">
                  {t('onboarding.getStarted')}
                </Text>
                <Icon as={ArrowRight} size={18} color="onSun" />
              </Box>
            </Animated.View>
          </Tap>
        </Animated.View>
      </View>
    </>
  );
};
