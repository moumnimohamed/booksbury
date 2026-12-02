import type { LucideIcon } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { useAudience } from '@/hooks/useAudience';
import { useTheme } from '@/hooks/useTheme';
import { radius, space, type ColorName } from '@/theme/tokens';

import { Icon } from './Icon';
import { Spinner } from './Spinner';
import { Text } from './Text';

const styles = StyleSheet.create({
  base: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space[2], borderRadius: radius.md },
  full: { alignSelf: 'stretch' },
  hidden: { opacity: 0 },
  spinner: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' },
});

const SMALL_HEIGHT = 36;

export type ButtonVariant = 'primary' | 'ink' | 'neutral' | 'ghost' | 'glass';

const COLORS: Record<ButtonVariant, { fill: ColorName; pressed: ColorName; text: ColorName; border?: ColorName }> = {
  // The one yellow action of a screen.
  primary: { fill: 'sun400', pressed: 'accentStrong', text: 'onSun' },
  ink: { fill: 'ink', pressed: 'inkMuted', text: 'onInk' },
  neutral: { fill: 'surface100', pressed: 'surface200', text: 'ink' },
  ghost: { fill: 'transparent', pressed: 'surface100', text: 'ink', border: 'lineStrong' },
  // Only over pictures or the player.
  glass: { fill: 'glassFillStrong', pressed: 'glassFill', text: 'ink', border: 'glassStroke' },
};

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  /** `md` follows the mascot dial (48px, 56px for kids). `sm` is a compact 36px. */
  size?: 'md' | 'sm';
  icon?: LucideIcon;
  /** Shows a spinner over the label and ignores presses. */
  loading?: boolean;
  disabled?: boolean;
  /** Stretches to the width of its parent. */
  full?: boolean;
  accessibilityLabel?: string;
};

/**
 * The flat buttons of DESIGN.md. `primary` (yellow) is for the one main action
 * in view, `ink` for a strong secondary, `neutral` for quiet ones, `ghost`
 * for opt-outs and `glass` over pictures.
 */
export const Button = ({
  label,
  onPress,
  variant = 'neutral',
  size = 'md',
  icon,
  loading = false,
  disabled = false,
  full = false,
  accessibilityLabel,
}: ButtonProps) => {
  const { colors } = useTheme();
  const { touch } = useAudience();
  const palette = COLORS[variant];
  const isInactive = disabled || loading;

  return (
    <Pressable
      onPress={onPress}
      disabled={isInactive}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: isInactive, busy: loading }}
      style={({ pressed }) => [
        styles.base,
        full && styles.full,
        {
          height: size === 'md' ? touch : SMALL_HEIGHT,
          paddingHorizontal: size === 'md' ? space[5] : space[4],
          backgroundColor: colors[pressed ? palette.pressed : palette.fill],
        },
        !!palette.border && { borderWidth: 1, borderColor: colors[palette.border] },
        disabled && { opacity: 0.45 },
      ]}>
      <View style={[styles.base, loading && styles.hidden]}>
        {!!icon && <Icon as={icon} size={size === 'md' ? 20 : 16} color={palette.text} />}
        <Text variant="label" color={palette.text} numberOfLines={1}>
          {label}
        </Text>
      </View>
      {loading && (
        <View style={styles.spinner}>
          <Spinner color={palette.text} />
        </View>
      )}
    </Pressable>
  );
};
