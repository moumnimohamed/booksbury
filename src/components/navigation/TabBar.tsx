import type { TabListProps, TabTriggerSlotProps } from 'expo-router/ui';
import type { LucideIcon } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { Glass } from '@/components/ui/Glass';
import { Icon } from '@/components/ui/Icon';
import { Text } from '@/components/ui/Text';
import { layout } from '@/constants/layout';
import { useTabBarBottom } from '@/hooks/useBottomSpace';
import { useTheme } from '@/hooks/useTheme';
import { radius, space } from '@/theme/tokens';

const styles = StyleSheet.create({
  bar: { position: 'absolute', left: layout.tabBarSide, right: layout.tabBarSide },
  row: { flexDirection: 'row', alignItems: 'center', height: layout.tabBarHeight, padding: space[2], gap: space[1] },
  item: { flex: 1, height: '100%', alignItems: 'center', justifyContent: 'center', gap: 2, borderRadius: radius.pill },
});

/**
 * The floating glass tab bar of DESIGN.md (Android and iOS before 26; iOS 26
 * uses the system tab bar). Inset from the edges and the home indicator.
 */
export const TabBar = ({ children, style, ...rest }: TabListProps) => {
  const bottom = useTabBarBottom();
  return (
    <View {...rest} style={[style, styles.bar, { bottom }]}>
      <Glass radius="xl" contentStyle={styles.row}>
        {children}
      </Glass>
    </View>
  );
};

type TabBarItemProps = Omit<TabTriggerSlotProps, 'ref'> & {
  icon: LucideIcon;
  label: string;
};

/** One tab: icon and label, always both. The active one is the solid yellow pill, the only yellow in the bar. */
export const TabBarItem = ({ icon, label, isFocused = false, ...rest }: TabBarItemProps) => {
  const { colors } = useTheme();
  const color = isFocused ? 'onSun' : 'inkMuted';
  return (
    <Pressable
      {...rest}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: isFocused }}
      style={({ pressed }) => [styles.item, isFocused && { backgroundColor: colors.sun400 }, pressed && !isFocused && { backgroundColor: colors.surface200 }]}>
      <Icon as={icon} size={22} color={color} />
      <Text variant="caption" color={color} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
};
