import type { TabListProps, TabTriggerSlotProps } from 'expo-router/ui';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/ui/Icon';
import { useTheme } from '@/theme';

/** Bottom bar container (Figma node 891:1615). */
export function TabBar({ children, style, ...rest }: TabListProps) {
  const { colors, dimensions, shadows, spacing } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      {...rest}
      style={[
        style,
        {
          flexDirection: 'row',
          justifyContent: 'space-between',
          paddingTop: dimensions.tabBar.iconTop,
          paddingBottom: Math.max(insets.bottom - dimensions.tabBar.insetOverlap, dimensions.tabBar.minBottomPadding),
          // The icons start 40pt from the edges in the design.
          paddingHorizontal: spacing.screen * 2,
          backgroundColor: colors.background,
        },
        shadows.bar,
      ]}>
      {children}
    </View>
  );
}

type TabBarItemProps = Omit<TabTriggerSlotProps, 'ref'> & {
  icon: IconName;
  /** Icon drawn when the tab is selected. Defaults to `icon`. */
  activeIcon?: IconName;
  label: string;
};

/** One tab: an icon with a gold dot under it when selected. */
export function TabBarItem({ icon, activeIcon, label, isFocused = false, ...rest }: TabBarItemProps) {
  const { colors, dimensions, radius } = useTheme();
  return (
    <Pressable
      {...rest}
      hitSlop={dimensions.hitSlop}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: isFocused }}
      style={{ alignItems: 'center', gap: dimensions.tabBar.dotGap }}>
      <Icon name={isFocused ? (activeIcon ?? icon) : icon} />
      <View
        style={{
          width: dimensions.tabBar.dot,
          height: dimensions.tabBar.dot,
          borderRadius: radius.pill,
          backgroundColor: isFocused ? colors.accent : colors.backgroundTransparent,
        }}
      />
    </Pressable>
  );
}
