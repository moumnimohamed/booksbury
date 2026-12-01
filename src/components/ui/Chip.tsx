import { Pressable } from 'react-native';

import { useTheme } from '@/theme';

import { AppText } from './AppText';

type ChipProps = {
  label: string;
  selected: boolean;
  onPress: () => void;
};

/** Category pill of the Home screen: beige, black when selected. */
export function Chip({ label, selected, onPress }: ChipProps) {
  const { colors, dimensions, radius } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={({ pressed }) => ({
        height: dimensions.chip.height,
        paddingHorizontal: dimensions.chip.paddingHorizontal,
        borderRadius: radius.pill,
        backgroundColor: selected ? colors.primary : colors.surface,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.8 : 1,
      })}>
      <AppText variant="body" color={selected ? 'textOnPrimary' : 'textPrimary'} numberOfLines={1}>
        {label}
      </AppText>
    </Pressable>
  );
}
