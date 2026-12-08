import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/hooks/useTheme';
import { radius, space } from '@/theme/tokens';

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  sheet: { maxHeight: '88%', borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, borderWidth: 1, borderBottomWidth: 0 },
  handleArea: { alignItems: 'center', paddingTop: space[2], paddingBottom: space[2] },
  handle: { width: 36, height: 4, borderRadius: radius.pill },
});

type SheetProps = {
  isOpen: boolean;
  onClose: () => void;
  children: ReactNode;
  /**
   * Darkens what is behind. Turn it off when the page must stay visible while
   * the sheet is open (the reader's text settings).
   */
  isDimmed?: boolean;
};

/**
 * A bottom sheet: `surface0`, `radius-lg` top corners, over a scrim. Tapping
 * outside or the system back gesture closes it. It rises above the keyboard.
 */
export const Sheet = ({ isOpen, onClose, children, isDimmed = true }: SheetProps) => {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  // The modal draws under the Android system bars (translucent), so the window
  // is not resized for the keyboard there: the sheet is lifted by its height.
  // iOS is handled by KeyboardAvoidingView.
  const [androidKeyboardHeight, setAndroidKeyboardHeight] = useState(0);
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const show = Keyboard.addListener('keyboardDidShow', (event) => setAndroidKeyboardHeight(event.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardDidHide', () => setAndroidKeyboardHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const bottomPadding = androidKeyboardHeight > 0 ? androidKeyboardHeight : insets.bottom;

  return (
    <Modal visible={isOpen} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.root}>
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}
          style={[StyleSheet.absoluteFill, { backgroundColor: isDimmed ? colors.scrim : colors.transparent }]}
        />
        <View style={[styles.sheet, { backgroundColor: colors.surface0, borderColor: colors.line, paddingBottom: bottomPadding }]}>
          <View style={styles.handleArea}>
            <View style={[styles.handle, { backgroundColor: colors.surface200 }]} />
          </View>
          {children}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};
