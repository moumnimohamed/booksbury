import { View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme';

type ProgressBarProps = {
  /** Between 0 and 1. */
  value: number;
  style?: StyleProp<ViewStyle>;
};

export function ProgressBar({ value, style }: ProgressBarProps) {
  const { colors, dimensions, radius } = useTheme();
  const ratio = Math.min(Math.max(value, 0), 1);
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(ratio * 100) }}
      style={[
        {
          height: dimensions.progress.height,
          borderRadius: radius.pill,
          backgroundColor: colors.border,
          overflow: 'hidden',
        },
        style,
      ]}>
      <View style={{ width: `${ratio * 100}%`, height: '100%', backgroundColor: colors.accent }} />
    </View>
  );
}
