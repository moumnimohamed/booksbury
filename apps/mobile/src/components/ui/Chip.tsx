import type { LucideIcon } from 'lucide-react-native';
import { Pressable, StyleSheet } from 'react-native';

import { useTheme } from '@/hooks/useTheme';
import { haptics } from '@/services/haptics/haptics';
import { radius, space } from '@/theme/tokens';

import { Icon } from './Icon';
import { Text } from './Text';

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[1],
    height: 36,
    paddingHorizontal: space[4],
    borderRadius: radius.pill,
    borderWidth: 1,
  },
});

type ChipProps = {
  label: string;
  /** The chosen chip: solid yellow. The others are outlined. */
  active?: boolean;
  onPress?: () => void;
  icon?: LucideIcon;
  accessibilityLabel?: string;
};

/** A filter or genre chip. Only the active one is yellow. */
export const Chip = ({ label, active = false, onPress, icon, accessibilityLabel }: ChipProps) => {
  const { colors } = useTheme();
  const textColor = active ? 'onSun' : 'ink';
  const handlePress = (): void => {
    haptics.selection();
    onPress?.();
  };

  return (
    <Pressable
      onPress={handlePress}
      disabled={!onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected: active }}
      style={({ pressed }) => [
        styles.base,
        {
          backgroundColor: active ? colors.sun400 : colors.surface0,
          borderColor: active ? colors.sun400 : colors.line,
        },
        pressed && { backgroundColor: active ? colors.accentStrong : colors.surface100 },
      ]}>
      {!!icon && <Icon as={icon} size={16} color={textColor} />}
      <Text variant="label" color={textColor} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
};
