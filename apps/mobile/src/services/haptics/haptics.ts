import { impactAsync, ImpactFeedbackStyle, notificationAsync, NotificationFeedbackType, selectionAsync } from 'expo-haptics';

// A phone without a haptic motor, or with system haptics turned off, just stays still.
const ignore = (): void => undefined;

/**
 * Haptics the way well-made apps use them: sparing, and tied to a meaning.
 * A light tick when a choice changes, a soft tap when something is committed,
 * and the notification patterns only for real outcomes. Never on every button.
 */
export const haptics = {
  /** A choice changed: a page turned, a chip or tab picked, a swipe crossing its threshold. */
  selection: (): void => void selectionAsync().catch(ignore),
  /** Something was committed by the finger: a card swiped away or flipped. */
  tap: (): void => void impactAsync(ImpactFeedbackStyle.Light).catch(ignore),
  /** A real success: the onboarding done, a word now known. */
  success: (): void => void notificationAsync(NotificationFeedbackType.Success).catch(ignore),
  /** Before something that cannot be undone, like deleting the account. */
  warning: (): void => void notificationAsync(NotificationFeedbackType.Warning).catch(ignore),
};
