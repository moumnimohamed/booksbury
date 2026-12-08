import { useState } from 'react';
import { I18nManager, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';

import { Text } from '@/components/ui/Text';
import { useTheme } from '@/hooks/useTheme';
import { space } from '@/theme/tokens';
import { titleWords } from '@/utils/titleWords';

import { DoodleUnderline } from './Doodles';

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: space[2] },
  reversed: { flexDirection: 'row-reverse' },
  hidden: { opacity: 0 },
  underline: { position: 'absolute', left: 0, bottom: -2 },
});

const ARABIC = /[؀-ۿ]/;

/** Time between two words coming in. */
export const WORD_DELAY_MS = 110;
export const WORD_IN_MS = 420;
const WORD_OUT_MS = 180;

type AnimatedTitleProps = {
  text: string;
  /** The page is on screen: the words come in again each time it shows. */
  isActive: boolean;
  /** A word drawn with a yellow doodle underline, like a caught word. */
  markedWord?: string;
  /** Milliseconds before the first word comes in: the picture of the page comes first. */
  startDelay?: number;
};

type MarkedWordProps = { word: string };

/** A title word with the yellow hand-drawn underline under it. */
const MarkedWord = ({ word }: MarkedWordProps) => {
  const { colors } = useTheme();
  const [wordWidth, setWordWidth] = useState(0);
  const handleLayout = (event: LayoutChangeEvent): void => setWordWidth(Math.round(event.nativeEvent.layout.width));
  return (
    <View onLayout={handleLayout}>
      <Text variant="display" align="center">
        {word}
      </Text>
      {wordWidth > 0 && (
        <View style={styles.underline}>
          <DoodleUnderline width={wordWidth} color={colors.sun400} />
        </View>
      )}
    </View>
  );
};

/**
 * A big title whose words rise and fade in one after the other. Screen
 * readers hear the whole title at once. With "Reduce motion" on, Reanimated
 * shows the words without moving them.
 */
export const AnimatedTitle = ({ text, isActive, markedWord, startDelay = 0 }: AnimatedTitleProps) => {
  const words = titleWords(text);
  // The row of words runs the way the title is written, not the way the layout runs:
  // an Arabic title before the restart, or Dunkey's Latin name in an Arabic layout.
  const isRowReversed = ARABIC.test(text) !== I18nManager.isRTL;
  return (
    <View style={[styles.row, isRowReversed && styles.reversed]} accessible accessibilityRole="header" accessibilityLabel={text}>
      {words.map((word, index) => (
        <Animated.View
          // A new key each time the page shows replays the entrance.
          key={`${isActive ? 'in' : 'out'}-${index}-${word}`}
          entering={isActive ? FadeInDown.delay(startDelay + index * WORD_DELAY_MS).duration(WORD_IN_MS) : undefined}
          exiting={isActive ? FadeOut.duration(WORD_OUT_MS) : undefined}
          style={!isActive && styles.hidden}>
          {word === markedWord ? (
            <MarkedWord word={word} />
          ) : (
            <Text variant="display" align="center">
              {word}
            </Text>
          )}
        </Animated.View>
      ))}
    </View>
  );
};
