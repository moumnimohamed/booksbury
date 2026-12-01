import type { TabListProps, TabTriggerSlotProps } from 'expo-router/ui';
import { Pressable, View } from 'react-native';

import { Icon, type IconName } from '@/components/ui/Icon';
import { useTabBarBottom } from '@/hooks/useBottomSpace';
import { useTheme } from '@/theme';

/** Floating dark pill holding the four tabs (Figma Home, "Footer / Nav"). */
export function TabBar({ children, style, ...rest }: TabListProps) {
  const { colors, dimensions, radius, shadows, spacing } = useTheme();
  const bottom = useTabBarBottom();
  return (
    <View
      {...rest}
      style={[
        style,
        {
          position: 'absolute',
          left: dimensions.tabBar.sideInset,
          right: dimensions.tabBar.sideInset,
          bottom,
          height: dimensions.tabBar.height,
          borderRadius: radius.pill,
          backgroundColor: colors.bar,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-around',
          paddingHorizontal: spacing.sm,
        },
        shadows.floating,
      ]}>
      {children}
    </View>
  );
}

type TabBarItemProps = Omit<TabTriggerSlotProps, 'ref'> & {
  icon: IconName;
  /** Filled icon drawn when the tab is selected. */
  activeIcon: IconName;
  label: string;
};

/** One tab: a light outline icon, filled in coral when selected. */
export function TabBarItem({ icon, activeIcon, label, isFocused = false, ...rest }: TabBarItemProps) {
  const { dimensions } = useTheme();
  return (
    <Pressable
      {...rest}
      hitSlop={dimensions.hitSlop}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: isFocused }}
      style={({ pressed }) => ({
        width: dimensions.roundButton + 16,
        height: dimensions.roundButton,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.7 : 1,
      })}>
      <Icon name={isFocused ? activeIcon : icon} color={isFocused ? 'accent' : 'iconOnBar'} />
    </Pressable>
  );
}
