import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme';

type ScreenProps = {
  children: ReactNode;
  /** Adds the bottom safe area. Off for screens that sit above the tab bar. */
  bottomInset?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** Page background plus the safe area and top gap every Figma screen uses. */
export function Screen({ children, bottomInset = false, style }: ScreenProps) {
  const { colors, dimensions } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        {
          flex: 1,
          backgroundColor: colors.background,
          paddingTop: insets.top + dimensions.header.topGap,
          paddingBottom: bottomInset ? insets.bottom : 0,
        },
        style,
      ]}>
      {children}
    </View>
  );
}
