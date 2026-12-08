import type { LucideIcon } from 'lucide-react-native';
import Check from 'lucide-react-native/icons/check';
import { useState, type ComponentRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';

import { useAudience } from '@/hooks/useAudience';
import { useTheme } from '@/hooks/useTheme';
import { space } from '@/theme/tokens';

import { Glass } from './Glass';
import { Icon } from './Icon';
import { Text } from './Text';

const styles = StyleSheet.create({
  menu: { position: 'absolute', minWidth: 220 },
  item: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingHorizontal: space[4] },
  check: { marginStart: 'auto' },
});

const GAP = space[2];

export type MenuItem = {
  key: string;
  label: string;
  icon?: LucideIcon;
  onPress: () => void;
  /** A delete: drawn in the danger colour. */
  isDanger?: boolean;
  disabled?: boolean;
  /** The current choice of a pick list (a voice): a check at the end, announced as selected. */
  isSelected?: boolean;
};

type Anchor = { x: number; y: number; width: number; height: number };

type MenuProps = {
  items: MenuItem[];
  /** Draws what opens the menu. Call `open` from its `onPress`. */
  trigger: (open: () => void) => ReactNode;
  /** Where the menu appears from the trigger. `below` by default. */
  placement?: 'above' | 'below';
};

/**
 * A glass menu that opens next to its trigger: the "+" menu of the Library,
 * the "⋯" menu of a flashcard. Tapping outside closes it.
 */
export const Menu = ({ items, trigger, placement = 'below' }: MenuProps) => {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { touch } = useAudience();
  const window = useWindowDimensions();
  // The trigger view is kept as state, not as a ref: the open handler is given to the trigger
  // while rendering, and a function that reads a ref must not be used during render.
  const [triggerView, setTriggerView] = useState<ComponentRef<typeof View> | null>(null);
  const [menuAnchor, setMenuAnchor] = useState<Anchor | null>(null);

  const handleOpen = (): void => {
    triggerView?.measureInWindow((x, y, width, height) => setMenuAnchor({ x, y, width, height }));
  };
  const handleClose = (): void => setMenuAnchor(null);

  const menuPosition = (anchor: Anchor) => {
    // Opens towards the side of the screen with more room.
    const isOnRight = anchor.x + anchor.width / 2 > window.width / 2;
    const horizontal = isOnRight ? { right: Math.max(space[4], window.width - anchor.x - anchor.width) } : { left: Math.max(space[4], anchor.x) };
    const vertical = placement === 'above' ? { bottom: window.height - anchor.y + GAP } : { top: anchor.y + anchor.height + GAP };
    return { ...horizontal, ...vertical };
  };

  return (
    <>
      {/* collapsable={false} keeps the native view, which measureInWindow needs on Android. */}
      <View ref={setTriggerView} collapsable={false}>
        {trigger(handleOpen)}
      </View>
      <Modal visible={menuAnchor !== null} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={handleClose}>
        <Pressable style={StyleSheet.absoluteFill} onPress={handleClose} accessibilityRole="button" accessibilityLabel={t('ui.closeMenu')} />
        {menuAnchor !== null && (
          <Glass strong radius="md" style={[styles.menu, menuPosition(menuAnchor)]} accessibilityRole="menu">
            {items.map((item) => {
              const color = item.isDanger ? 'danger' : 'ink';
              return (
                <Pressable
                  key={item.key}
                  disabled={item.disabled}
                  accessibilityRole="menuitem"
                  accessibilityLabel={item.label}
                  accessibilityState={{ disabled: item.disabled, selected: item.isSelected }}
                  onPress={() => {
                    handleClose();
                    item.onPress();
                  }}
                  style={({ pressed }) => [
                    styles.item,
                    { height: touch },
                    pressed && { backgroundColor: colors.surface200 },
                    !!item.disabled && { opacity: 0.45 },
                  ]}>
                  {!!item.icon && <Icon as={item.icon} size={20} color={color} />}
                  <Text variant="label" color={color} numberOfLines={1}>
                    {item.label}
                  </Text>
                  {!!item.isSelected && (
                    <View style={styles.check}>
                      <Icon as={Check} size={20} color={color} />
                    </View>
                  )}
                </Pressable>
              );
            })}
          </Glass>
        )}
      </Modal>
    </>
  );
};
