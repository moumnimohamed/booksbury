import { Alert, Platform } from 'react-native';

import { i18n } from '@/i18n/i18n';

type ConfirmOptions = {
  title: string;
  message: string;
  /** Label of the destructive button. */
  confirmLabel: string;
};

/**
 * Asks the user to confirm a destructive action. Resolves to `true` when they
 * accept. Uses the native alert on devices and the browser dialog on web,
 * where React Native's alert does nothing.
 */
export const confirmDestructive = ({ title, message, confirmLabel }: ConfirmOptions): Promise<boolean> => {
  if (Platform.OS === 'web') {
    return Promise.resolve(globalThis.confirm(`${title}\n\n${message}`));
  }
  return new Promise((resolve) => {
    Alert.alert(
      title,
      message,
      [
        { text: i18n.t('common.cancel'), style: 'cancel', onPress: () => resolve(false) },
        { text: confirmLabel, style: 'destructive', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
};

/** Asks the user to accept an action that is not destructive, like a restart. Resolves to `true` when they accept. */
export const confirmAction = ({ title, message, confirmLabel, cancelLabel }: ConfirmOptions & { cancelLabel: string }): Promise<boolean> => {
  if (Platform.OS === 'web') {
    return Promise.resolve(globalThis.confirm(`${title}\n\n${message}`));
  }
  return new Promise((resolve) => {
    Alert.alert(
      title,
      message,
      [
        { text: cancelLabel, style: 'cancel', onPress: () => resolve(false) },
        { text: confirmLabel, onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
};
