import { Alert, Platform } from 'react-native';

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
        { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
        { text: confirmLabel, style: 'destructive', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
};
