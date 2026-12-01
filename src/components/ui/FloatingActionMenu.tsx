import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';

import { useBottomSpace } from '@/hooks/useBottomSpace';
import { useTheme } from '@/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

export type FloatingAction = {
  icon: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
};

type FloatingActionMenuProps = {
  actions: FloatingAction[];
};

const BUTTON = 56;

/**
 * A round coral "+" floating above the tab bar. Tapping it lists the actions
 * above it as labelled pills over a dimmed screen. Picking one, or tapping
 * outside, closes the list.
 */
export function FloatingActionMenu({ actions }: FloatingActionMenuProps) {
  const { colors, radius, shadows, spacing } = useTheme();
  const [open, setOpen] = useState(false);
  // Just above the tab bar and the mini player.
  const bottom = useBottomSpace() - spacing.xl + spacing.md;

  return (
    <>
      {open ? (
        <Animated.View entering={FadeIn.duration(120)} style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}>
          <Pressable
            onPress={() => setOpen(false)}
            accessibilityLabel="Close menu"
            style={{ flex: 1, backgroundColor: colors.scrim }}
          />
        </Animated.View>
      ) : null}

      <View pointerEvents="box-none" style={{ position: 'absolute', right: spacing.screen, bottom, alignItems: 'flex-end', gap: spacing.md }}>
        {open
          ? actions.map((action, index) => (
              <Animated.View key={action.label} entering={FadeInDown.delay((actions.length - index) * 30).duration(160)}>
                <Pressable
                  onPress={() => {
                    setOpen(false);
                    action.onPress();
                  }}
                  disabled={action.disabled}
                  accessibilityRole="button"
                  accessibilityLabel={action.label}
                  style={({ pressed }) => [
                    {
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: spacing.sm,
                      height: 48,
                      paddingLeft: spacing.lg,
                      paddingRight: spacing.lg,
                      borderRadius: radius.pill,
                      backgroundColor: colors.elevated,
                      opacity: action.disabled ? 0.5 : pressed ? 0.8 : 1,
                    },
                    shadows.floating,
                  ]}>
                  <AppText variant="label">{action.label}</AppText>
                  <Icon name={action.icon} size={20} />
                </Pressable>
              </Animated.View>
            ))
          : null}

        <Pressable
          onPress={() => setOpen((value) => !value)}
          accessibilityRole="button"
          accessibilityLabel={open ? 'Close menu' : 'Add or study'}
          accessibilityState={{ expanded: open }}
          style={({ pressed }) => [
            {
              width: BUTTON,
              height: BUTTON,
              borderRadius: radius.pill,
              backgroundColor: open ? colors.bar : colors.accent,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: pressed ? 0.85 : 1,
            },
            shadows.floating,
          ]}>
          <Icon name={open ? 'close' : 'add'} color={open ? 'iconOnBar' : 'textOnAccent'} />
        </Pressable>
      </View>
    </>
  );
}
