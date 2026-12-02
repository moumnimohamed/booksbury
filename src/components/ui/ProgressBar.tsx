import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/hooks/useTheme';
import { radius } from '@/theme/tokens';

const styles = StyleSheet.create({
  track: { borderRadius: radius.pill, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill },
});

type ProgressBarProps = {
  /** Between 0 and 1. */
  value: number;
  /** `ink` for listening progress. `sun` only for rewards (XP). */
  tone?: 'ink' | 'sun';
  height?: number;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

export const ProgressBar = ({ value, tone = 'ink', height = 4, accessibilityLabel, style }: ProgressBarProps) => {
  const { colors } = useTheme();
  const ratio = Math.min(Math.max(value, 0), 1);
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(ratio * 100) }}
      style={[styles.track, { height, backgroundColor: colors.surface200 }, style]}>
      <View style={[styles.fill, { width: `${ratio * 100}%`, backgroundColor: tone === 'sun' ? colors.sun300 : colors.ink }]} />
    </View>
  );
};
