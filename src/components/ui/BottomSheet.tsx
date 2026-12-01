import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, useWindowDimensions, View } from 'react-native';
import Animated, { SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme';

type BottomSheetProps = {
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
  /** Tallest the sheet may grow, as a share of the screen height. */
  maxHeight?: number;
  /** Dims the screen behind. Off for the text settings, so changes show on the page. */
  dim?: boolean;
};

/**
 * A sheet that slides up from the bottom, drawn by the screen itself (a
 * React Native modal), not a navigation route. It sizes to its content up
 * to `maxHeight`, and its content can be swapped while it stays open, so one
 * menu can lead to another without a second sheet.
 */
export function BottomSheet({ visible, onClose, children, maxHeight = 0.85, dim = true }: BottomSheetProps) {
  const { colors, radius, spacing } = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close"
          style={{ flex: 1, backgroundColor: dim ? colors.scrim : 'transparent' }}
        />
        <Animated.View
          entering={SlideInDown.duration(260)}
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            maxHeight: height * maxHeight,
            paddingBottom: insets.bottom,
            borderTopLeftRadius: radius.lg,
            borderTopRightRadius: radius.lg,
            backgroundColor: colors.background,
            boxShadow: `0px -8px 24px 0px ${colors.shadow}`,
          }}>
          <View style={{ alignItems: 'center', paddingTop: spacing.sm }}>
            <View style={{ width: 36, height: 5, borderRadius: radius.pill, backgroundColor: colors.border }} />
          </View>
          {children}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
