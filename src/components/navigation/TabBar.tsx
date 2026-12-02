import type { TabListProps, TabTriggerSlotProps } from 'expo-router/ui';
import type { LucideIcon } from 'lucide-react-native';

import { HStack } from '@/components/ui/hstack';
import { Icon } from '@/components/ui/icon';
import { Pressable } from '@/components/ui/pressable';
import { layout } from '@/constants/layout';
import { useTabBarBottom } from '@/hooks/useBottomSpace';

/** Floating dark pill holding the four tabs (Figma Home, "Footer / Nav"). */
export function TabBar({ children, style, ...rest }: TabListProps) {
  const bottom = useTabBarBottom();
  return (
    <HStack
      {...rest}
      className="absolute items-center justify-around rounded-full bg-bar px-2 shadow-xl"
      style={[style, { left: layout.tabBarSide, right: layout.tabBarSide, bottom, height: layout.tabBarHeight }]}>
      {children}
    </HStack>
  );
}

type TabBarItemProps = Omit<TabTriggerSlotProps, 'ref'> & {
  icon: LucideIcon;
  label: string;
};

/** One tab: a light outline icon, coral when selected. */
export function TabBarItem({ icon, label, isFocused = false, ...rest }: TabBarItemProps) {
  return (
    <Pressable
      {...rest}
      hitSlop={10}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: isFocused }}
      className="h-12 w-16 items-center justify-center data-[active=true]:opacity-70">
      <Icon as={icon} size="xl" className={isFocused ? 'text-brand' : 'text-bar-foreground'} />
    </Pressable>
  );
}
