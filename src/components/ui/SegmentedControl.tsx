import { Pressable, View } from 'react-native';

import { useTheme } from '@/theme';

import { AppText } from './AppText';

type SegmentedControlProps<T extends string> = {
  options: readonly { key: T; label: string }[];
  selected: T;
  onSelect: (key: T) => void;
};

/** Two or three options in a sand pill, the selected one in black. */
export function SegmentedControl<T extends string>({ options, selected, onSelect }: SegmentedControlProps<T>) {
  const { colors, dimensions, radius, spacing } = useTheme();
  return (
    <View
      accessibilityRole="tablist"
      style={{
        flexDirection: 'row',
        padding: spacing.xs,
        borderRadius: radius.pill,
        backgroundColor: colors.surface,
      }}>
      {options.map((option) => {
        const active = option.key === selected;
        return (
          <Pressable
            key={option.key}
            onPress={() => onSelect(option.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={{
              flex: 1,
              height: dimensions.segment.height,
              borderRadius: radius.pill,
              backgroundColor: active ? colors.primary : undefined,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <AppText variant="label" color={active ? 'textOnPrimary' : 'textPrimary'}>
              {option.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}
