import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { useTheme } from '@/hooks/useTheme';
import { radius, space } from '@/theme/tokens';

const styles = StyleSheet.create({
  bubble: { alignSelf: 'flex-start', paddingHorizontal: space[4], paddingVertical: space[2], borderRadius: radius.xl },
});

/** The small corner that points at Dunkey. */
const TAIL_RADIUS = 6;

type SpeechBubbleProps = {
  /** What Dunkey says: under six words, dry and warm. He never scolds. */
  text: string;
  /** Where Dunkey stands from the bubble. */
  dunkeyAt?: 'left' | 'right' | 'below';
};

/** Dunkey's speech bubble: the faint yellow glass tint, used for nothing else. */
export const SpeechBubble = ({ text, dunkeyAt = 'left' }: SpeechBubbleProps) => {
  const { colors } = useTheme();
  const tail = {
    left: { borderBottomLeftRadius: TAIL_RADIUS },
    right: { borderBottomRightRadius: TAIL_RADIUS },
    below: { borderBottomLeftRadius: TAIL_RADIUS },
  }[dunkeyAt];

  return (
    <View style={[styles.bubble, tail, { backgroundColor: colors.glassTintSun }]}>
      <Text variant="label">{text}</Text>
    </View>
  );
};
