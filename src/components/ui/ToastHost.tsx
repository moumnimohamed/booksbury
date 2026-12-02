import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useToastStore } from '@/store/toastStore';
import { space } from '@/theme/tokens';

import { Glass } from './Glass';
import { Icon } from './Icon';
import { Tag } from './Tag';
import { Text } from './Text';

const styles = StyleSheet.create({
  host: { position: 'absolute', left: space[4], right: space[4], alignItems: 'center' },
  content: { flexDirection: 'row', alignItems: 'center', gap: space[2], paddingHorizontal: space[4], paddingVertical: space[3] },
  message: { flexShrink: 1 },
});

const VISIBLE_MS = 2600;

/**
 * Draws the glass toast of `showToast()` at the top of the screen. Mounted
 * once, in the root layout. Touches pass through around the toast.
 */
export const ToastHost = () => {
  const insets = useSafeAreaInsets();
  const activeToast = useToastStore((state) => state.activeToast);
  const hide = useToastStore((state) => state.hide);

  useEffect(() => {
    if (!activeToast) return;
    const timer = setTimeout(() => hide(activeToast.id), VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [activeToast, hide]);

  if (!activeToast) return null;

  return (
    <View pointerEvents="box-none" style={[styles.host, { top: insets.top + space[2] }]}>
      <Animated.View key={activeToast.id} entering={FadeInUp.duration(180)} exiting={FadeOutUp.duration(180)}>
        <Glass strong radius="pill" contentStyle={styles.content} accessibilityRole="alert" accessibilityLiveRegion="polite">
          {!!activeToast.icon && <Icon as={activeToast.icon} size={18} />}
          <Text variant="label" numberOfLines={2} style={styles.message}>
            {activeToast.message}
          </Text>
          {!!activeToast.reward && <Tag label={activeToast.reward} tone="sun" />}
        </Glass>
      </Animated.View>
    </View>
  );
};
