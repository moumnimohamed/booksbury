import { BottomSheetBackdrop, BottomSheetModal, BottomSheetView, type BottomSheetBackdropProps } from '@gorhom/bottom-sheet';
import { useEffect, useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { BackHandler, StyleSheet, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/hooks/useTheme';
import { radius, space } from '@/theme/tokens';

/** A sheet never covers more than this share of the screen height. */
const MAX_HEIGHT_RATIO = 0.88;
const HANDLE_WIDTH = 36;
const HANDLE_HEIGHT = 4;
/** Height of the handle area: its padding and the bar. */
const HANDLE_AREA = space[2] * 2 + HANDLE_HEIGHT;

const styles = StyleSheet.create({
  background: { borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, borderWidth: 1, borderBottomWidth: 0 },
  handleArea: { paddingTop: space[2], paddingBottom: space[2] },
  handle: { width: HANDLE_WIDTH, height: HANDLE_HEIGHT, borderRadius: radius.pill },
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
 * A bottom sheet: `surface0`, `radius-lg` top corners, over a scrim. It
 * slides up, follows the finger and closes on a swipe down, a tap outside
 * or the Android back button. It takes the height of its content, up to 88%
 * of the screen, and rises with the keyboard.
 *
 * Scrolling content inside goes in `SheetScrollView` and text inputs in
 * `TextField`, which both hand their gestures and the keyboard to the sheet.
 * Needs `BottomSheetModalProvider` at the root (src/app/_layout.tsx).
 */
export const Sheet = ({ isOpen, onClose, children, isDimmed = true }: SheetProps) => {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const sheetRef = useRef<BottomSheetModal>(null);
  const isPresentedRef = useRef(false);
  const maxHeight = Math.round(height * MAX_HEIGHT_RATIO);

  useEffect(() => {
    if (isOpen) {
      sheetRef.current?.present();
      isPresentedRef.current = true;
    } else if (isPresentedRef.current) {
      sheetRef.current?.dismiss();
    }
  }, [isOpen]);

  // The library does not close its sheets with the Android back button, the system sheets do.
  useEffect(() => {
    if (!isOpen) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => subscription.remove();
  }, [isOpen, onClose]);

  // Called once the closing slide ends, whoever closed it. Only a swipe or a tap outside needs to tell the owner.
  const handleDismiss = (): void => {
    isPresentedRef.current = false;
    if (isOpen) onClose();
  };

  const renderBackdrop = (props: BottomSheetBackdropProps) => (
    <BottomSheetBackdrop
      {...props}
      appearsOnIndex={0}
      disappearsOnIndex={-1}
      pressBehavior="close"
      opacity={isDimmed ? 1 : 0}
      accessibilityLabel={t('common.close')}
      style={[props.style, { backgroundColor: isDimmed ? colors.scrim : colors.transparent }]}
    />
  );

  return (
    <BottomSheetModal
      ref={sheetRef}
      enableDynamicSizing
      maxDynamicContentSize={maxHeight}
      enablePanDownToClose
      onDismiss={handleDismiss}
      backdropComponent={renderBackdrop}
      keyboardBehavior="interactive"
      keyboardBlurBehavior="restore"
      android_keyboardInputMode="adjustResize"
      topInset={insets.top}
      backgroundStyle={[styles.background, { backgroundColor: colors.surface0, borderColor: colors.line }]}
      handleStyle={styles.handleArea}
      handleIndicatorStyle={[styles.handle, { backgroundColor: colors.surface200 }]}>
      {/* The cap lets a scroll view inside shrink to the space left and scroll, instead of growing past the sheet. */}
      <BottomSheetView style={{ maxHeight: maxHeight - HANDLE_AREA, paddingBottom: insets.bottom }}>{children}</BottomSheetView>
    </BottomSheetModal>
  );
};
