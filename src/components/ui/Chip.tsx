import { Pressable } from 'react-native';

import { useTheme } from '@/theme';

import { AppText } from './AppText';

type ChipProps = {
  label: string;
  selected: boolean;
  onPress: () => void;
};

/** Filter chip from the Explore screen. */
export function Chip({ label, selected, onPress }: ChipProps) {
  const { colors, dimensions, radius, shadows } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[
        {
          height: dimensions.chip.height,
          paddingHorizontal: dimensions.chip.paddingHorizontal,
          borderRadius: radius.md,
          borderWidth: dimensions.borderWidth,
          borderColor: selected ? colors.borderActive : colors.border,
          backgroundColor: selected ? colors.surface : colors.background,
          alignItems: 'center',
          justifyContent: 'center',
        },
        shadows.chip,
      ]}>
      <AppText variant="label" color={selected ? 'textPrimary' : 'textMuted'} numberOfLines={1}>
        {label}
      </AppText>
    </Pressable>
  );
}
