import { BlurView } from 'expo-blur';
import { Platform, StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';

import { useTheme } from '@/hooks/useTheme';
import { blur, radius as radii, type Radius } from '@/theme/tokens';

const styles = StyleSheet.create({
  clip: { overflow: 'hidden', borderWidth: 1 },
});

// expo-blur only blurs live content on Android through a BlurTargetView
// wrapped around what is behind. Floating layers sit over whole screens, so
// Android gets the stronger fill instead of a blur.
const CAN_BLUR = Platform.OS === 'ios';

type GlassProps = ViewProps & {
  radius?: Radius;
  /** Over pictures (covers, AI images): a stronger fill and blur so text keeps its contrast. */
  strong?: boolean;
  /** Style of the inner view that holds the children (padding, row...). */
  contentStyle?: StyleProp<ViewStyle>;
};

/**
 * The glass surface of DESIGN.md, only for layers that float: tab bar, audio
 * player, selection bar, menus, toasts. Never put card content on it.
 */
export const Glass = ({ radius = 'lg', strong = false, style, contentStyle, children, ...rest }: GlassProps) => {
  const { colors, shadows, isDark } = useTheme();
  const isBlurred = CAN_BLUR;
  const fill = strong || !isBlurred ? colors.glassFillStrong : colors.glassFill;

  return (
    // The shadow lives on the outer view: the inner one clips its content to the radius.
    <View {...rest} style={[{ borderRadius: radii[radius], boxShadow: shadows.glass }, style]}>
      <View style={[styles.clip, { borderRadius: radii[radius], borderColor: colors.glassStroke, backgroundColor: fill }, contentStyle]}>
        {isBlurred && (
          <BlurView
            intensity={strong ? blur.glassStrong : blur.glass}
            tint={isDark ? 'dark' : 'light'}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />
        )}
        {children}
      </View>
    </View>
  );
};
