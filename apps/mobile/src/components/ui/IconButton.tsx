import type { LucideIcon } from 'lucide-react-native';
import type { ComponentRef, Ref } from 'react';
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { useAudience } from '@/hooks/useAudience';
import { useTheme } from '@/hooks/useTheme';
import { radius, type ColorName } from '@/theme/tokens';

import { Icon } from './Icon';
import { Spinner } from './Spinner';

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
});

export type IconButtonVariant = 'neutral' | 'primary' | 'ink' | 'outline' | 'glass' | 'plain';

const COLORS: Record<IconButtonVariant, { fill: ColorName; pressed: ColorName; icon: ColorName; border?: ColorName }> = {
  neutral: { fill: 'surface100', pressed: 'surface200', icon: 'ink' },
  primary: { fill: 'sun400', pressed: 'accentStrong', icon: 'onSun' },
  ink: { fill: 'ink', pressed: 'inkMuted', icon: 'onInk' },
  outline: { fill: 'surface0', pressed: 'surface100', icon: 'ink', border: 'line' },
  glass: { fill: 'glassFillStrong', pressed: 'glassFill', icon: 'ink', border: 'glassStroke' },
  plain: { fill: 'transparent', pressed: 'surface100', icon: 'ink' },
};

type IconButtonProps = {
  icon: LucideIcon;
  /** Read by screen readers: an icon alone says nothing. */
  accessibilityLabel: string;
  onPress?: () => void;
  onLongPress?: () => void;
  variant?: IconButtonVariant;
  /** Diameter. Follows the mascot dial (48px, 56px for kids) when left out. */
  size?: number;
  iconSize?: number;
  /** Filled icon: play and pause only. */
  filled?: boolean;
  loading?: boolean;
  disabled?: boolean;
  /** For toggles: announced as selected. */
  selected?: boolean;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
  ref?: Ref<ComponentRef<typeof Pressable>>;
};

/** A round button holding one icon. Smaller sizes get a hit slop up to the touch minimum. */
export const IconButton = ({
  icon,
  accessibilityLabel,
  onPress,
  onLongPress,
  variant = 'neutral',
  size,
  iconSize,
  filled = false,
  loading = false,
  disabled = false,
  selected,
  accessibilityHint,
  style,
  ref,
}: IconButtonProps) => {
  const { colors } = useTheme();
  const { touch } = useAudience();
  const palette = COLORS[variant];
  const diameter = size ?? touch;
  const isInactive = disabled || loading;

  return (
    <Pressable
      ref={ref}
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={isInactive}
      hitSlop={Math.max(0, (touch - diameter) / 2)}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: isInactive, busy: loading, selected }}
      style={({ pressed }) => [
        styles.base,
        { width: diameter, height: diameter, backgroundColor: colors[pressed ? palette.pressed : palette.fill] },
        !!palette.border && { borderWidth: 1, borderColor: colors[palette.border] },
        disabled && { opacity: 0.45 },
        style,
      ]}>
      {loading ? (
        <Spinner color={palette.icon} />
      ) : (
        <Icon as={icon} size={iconSize ?? Math.round(diameter * 0.46)} color={palette.icon} filled={filled} />
      )}
    </Pressable>
  );
};
