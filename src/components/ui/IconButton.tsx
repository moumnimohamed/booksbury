import { Pressable, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme, type ColorToken } from '@/theme';

import { Icon, type IconName } from './Icon';

type IconButtonProps = {
  icon: IconName;
  /** Read by screen readers. Required because the button has no text. */
  label: string;
  onPress: () => void;
  size?: number;
  color?: ColorToken;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function IconButton({ icon, label, onPress, size, color, disabled = false, style }: IconButtonProps) {
  const { dimensions } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={dimensions.hitSlop}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [{ opacity: disabled ? 0.35 : pressed ? 0.6 : 1 }, style]}>
      <Icon name={icon} size={size} color={color} />
    </Pressable>
  );
}
