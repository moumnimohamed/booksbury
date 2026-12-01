import { useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, Modal, Pressable, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { useTheme, type ColorToken } from '@/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

export type PopoverMenuItem = {
  icon: IconName;
  label: string;
  onPress: () => void;
  tone?: 'default' | 'danger';
  loading?: boolean;
  disabled?: boolean;
};

type PopoverMenuProps = {
  items: PopoverMenuItem[];
  /** Read by screen readers for the "…" button. */
  label: string;
};

const MENU_WIDTH = 210;
const ROW_HEIGHT = 46;

type Anchor = { x: number; y: number; width: number; height: number };

/**
 * A "…" button that opens a small menu next to it, like a tooltip. The menu
 * opens below the button, or above it near the bottom of the screen, and
 * closes on a tap outside or after an item is picked.
 */
export function PopoverMenu({ items, label }: PopoverMenuProps) {
  const { colors, dimensions, radius, shadows, spacing } = useTheme();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const buttonRef = useRef<ComponentRef<typeof View>>(null);
  const [anchor, setAnchor] = useState<Anchor | null>(null);

  const open = (): void => {
    buttonRef.current?.measureInWindow((x, y, width, height) => setAnchor({ x, y, width, height }));
  };
  const close = (): void => setAnchor(null);

  const menuHeight = items.length * ROW_HEIGHT + spacing.sm;
  const below = anchor ? anchor.y + anchor.height + spacing.xs : 0;
  const top = anchor && below + menuHeight > screenHeight - spacing.xxl ? anchor.y - menuHeight - spacing.xs : below;
  const left = anchor
    ? Math.min(Math.max(spacing.sm, anchor.x + anchor.width - MENU_WIDTH), screenWidth - MENU_WIDTH - spacing.sm)
    : 0;

  return (
    <>
      <Pressable
        ref={buttonRef}
        onPress={open}
        hitSlop={dimensions.hitSlop}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={({ pressed }) => ({
          width: 32,
          height: 32,
          borderRadius: radius.pill,
          backgroundColor: colors.background,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: pressed ? 0.7 : 1,
        })}>
        <Icon name="more-horizontal" size={18} />
      </Pressable>

      <Modal visible={anchor !== null} transparent animationType="none" statusBarTranslucent onRequestClose={close}>
        <Pressable style={{ flex: 1 }} onPress={close} accessibilityLabel="Close menu" />
        {anchor ? (
          <Animated.View
            entering={FadeIn.duration(120)}
            style={[
              {
                position: 'absolute',
                top,
                left,
                width: MENU_WIDTH,
                paddingVertical: spacing.xs,
                borderRadius: radius.md,
                backgroundColor: colors.elevated,
              },
              shadows.floating,
            ]}>
            {items.map((item) => {
              const color: ColorToken = item.tone === 'danger' ? 'error' : 'textPrimary';
              return (
                <Pressable
                  key={item.label}
                  disabled={item.disabled || item.loading}
                  onPress={() => {
                    close();
                    item.onPress();
                  }}
                  accessibilityRole="menuitem"
                  accessibilityLabel={item.label}
                  style={({ pressed }) => ({
                    height: ROW_HEIGHT,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: spacing.md,
                    paddingHorizontal: spacing.lg,
                    backgroundColor: pressed ? colors.surface : undefined,
                    opacity: item.disabled ? 0.4 : 1,
                  })}>
                  {item.loading ? (
                    <ActivityIndicator size="small" color={colors[color]} />
                  ) : (
                    <Icon name={item.icon} size={dimensions.icon.sm} color={color} />
                  )}
                  <AppText variant="body" color={color} numberOfLines={1}>
                    {item.label}
                  </AppText>
                </Pressable>
              );
            })}
          </Animated.View>
        ) : null}
      </Modal>
    </>
  );
}
