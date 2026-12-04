import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';
import { haptics } from '@/services/haptics/haptics';
import { radius, space } from '@/theme/tokens';

import { Text } from './Text';

const styles = StyleSheet.create({
  track: { flexDirection: 'row', padding: space[1], borderRadius: radius.md },
  segment: { flex: 1, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md - space[1] },
});

type SegmentedControlProps<T extends string> = {
  options: readonly { key: T; label: string }[];
  value: T;
  onChange: (key: T) => void;
  /** Inside a `surface100` group (settings rows): the track goes one step darker so it stays visible. */
  onNeutral?: boolean;
};

/** Two to four choices on a neutral track. The chosen segment is white, never yellow. */
export const SegmentedControl = <T extends string>({ options, value, onChange, onNeutral = false }: SegmentedControlProps<T>) => {
  const { colors, shadows } = useTheme();
  return (
    <View accessibilityRole="tablist" style={[styles.track, { backgroundColor: onNeutral ? colors.surface200 : colors.surface100 }]}>
      {options.map((option) => {
        const isChosen = option.key === value;
        return (
          <Pressable
            key={option.key}
            onPress={() => {
              if (isChosen) return;
              haptics.selection();
              onChange(option.key);
            }}
            accessibilityRole="tab"
            accessibilityLabel={option.label}
            accessibilityState={{ selected: isChosen }}
            style={[styles.segment, isChosen && { backgroundColor: colors.surface0, boxShadow: shadows.card }]}>
            <Text variant="label" color={isChosen ? 'ink' : 'inkMuted'} numberOfLines={1}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
};
