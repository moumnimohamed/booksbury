import type { ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Extrapolation, FadeIn, FadeInDown, FadeOut, interpolate, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { Text } from '@/components/ui/Text';
import { space } from '@/theme/tokens';
import { titleWords } from '@/utils/titleWords';

import { AnimatedTitle, WORD_DELAY_MS, WORD_IN_MS } from './AnimatedTitle';

const styles = StyleSheet.create({
  page: { flex: 1, paddingHorizontal: space[5], paddingBottom: space[3], gap: space[4] },
  picture: { alignItems: 'center', justifyContent: 'center' },
  texts: { gap: space[2] },
  content: { flex: 1 },
  hidden: { opacity: 0 },
});

/** Line by line: the picture comes in, then the title word by word, then the subtitle. */
const PICTURE_IN_MS = 450;
const TITLE_START_MS = 350;
const SUBTITLE_IN_MS = 400;
const CONTENT_AFTER_SUBTITLE_MS = 250;
/** A page that leaves fades out quickly, so the next one starts on a clean screen. */
const LEAVE_MS = 180;
/** How far the picture sinks while its page slides away. */
const PICTURE_DROP = 60;
/** How far the texts lag behind the page, as a part of the screen width. */
const TEXT_LAG = 0.3;

/** What the pager gives every page: whether it shows, where it sits, and how far the swipe is. */
export type OnboardingPageProps = {
  isActive: boolean;
  index: number;
  /** The pager's position: 2 is page 2 showing, 2.5 halfway to page 3. */
  progress: SharedValue<number>;
};

type IntroPageLayoutProps = OnboardingPageProps & {
  /** The picture or animation, centred in the upper part. */
  picture: ReactNode;
  title: string;
  subtitle: string;
  /** A title word drawn with a doodle underline. */
  markedWord?: string;
  /** Content under the texts, like the genre chips: the picture then gets less room. */
  children?: ReactNode;
};

/**
 * One onboarding page: a picture, then the animated title and the subtitle,
 * then any content. Like the demo it is modelled on, the picture rises and
 * fades in, and the texts slide in a little behind the page, following the
 * finger as the pages are swiped.
 */
export const IntroPageLayout = ({ picture, title, subtitle, markedWord, children, isActive, index, progress }: IntroPageLayoutProps) => {
  const { width } = useWindowDimensions();
  const hasContent = children !== undefined;
  // Until a page shows, it is empty: each part comes in, in order, when it does.
  // A new key each time the page shows replays the entrance, and the old part fades out.
  const entranceKey = isActive ? 'in' : 'out';
  const leave = isActive ? FadeOut.duration(LEAVE_MS) : undefined;
  const subtitleDelay = TITLE_START_MS + titleWords(title).length * WORD_DELAY_MS + WORD_IN_MS - 150;

  const pictureStyle = useAnimatedStyle(() => {
    const distance = Math.abs(progress.get() - index);
    return {
      opacity: interpolate(distance, [0, 0.7], [1, 0], Extrapolation.CLAMP),
      transform: [{ translateY: interpolate(distance, [0, 1], [0, PICTURE_DROP], Extrapolation.CLAMP) }],
    };
  });
  const textsStyle = useAnimatedStyle(() => {
    const distance = progress.get() - index;
    return {
      opacity: interpolate(Math.abs(distance), [0, 0.6], [1, 0], Extrapolation.CLAMP),
      transform: [{ translateX: interpolate(distance, [-1, 0, 1], [width * TEXT_LAG, 0, -width * TEXT_LAG], Extrapolation.CLAMP) }],
    };
  });

  return (
    <View style={styles.page}>
      <Animated.View style={[styles.picture, { flex: hasContent ? 0 : 1 }, pictureStyle]}>
        <Animated.View
          key={entranceKey}
          entering={isActive ? FadeInDown.duration(PICTURE_IN_MS) : undefined}
          exiting={leave}
          style={!isActive && styles.hidden}>
          {picture}
        </Animated.View>
      </Animated.View>
      <Animated.View style={[styles.texts, textsStyle]}>
        <AnimatedTitle text={title} isActive={isActive} markedWord={markedWord} startDelay={TITLE_START_MS} />
        <Animated.View
          key={entranceKey}
          entering={isActive ? FadeIn.delay(subtitleDelay).duration(SUBTITLE_IN_MS) : undefined}
          exiting={leave}
          style={!isActive && styles.hidden}>
          <Text color="inkMuted" align="center">
            {subtitle}
          </Text>
        </Animated.View>
      </Animated.View>
      {hasContent && (
        <Animated.View
          key={entranceKey}
          entering={isActive ? FadeIn.delay(subtitleDelay + CONTENT_AFTER_SUBTITLE_MS).duration(SUBTITLE_IN_MS) : undefined}
          exiting={leave}
          style={[styles.content, !isActive && styles.hidden]}>
          {children}
        </Animated.View>
      )}
    </View>
  );
};
