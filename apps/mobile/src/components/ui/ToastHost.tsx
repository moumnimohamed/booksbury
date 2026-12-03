import CircleAlert from 'lucide-react-native/icons/circle-alert';
import CircleCheck from 'lucide-react-native/icons/circle-check';
import Clock from 'lucide-react-native/icons/clock';
import Info from 'lucide-react-native/icons/info';
import { Toaster } from 'sonner-native';

import { useTheme } from '@/hooks/useTheme';
import { fonts, radius, space, typography } from '@/theme/tokens';

import { Icon } from './Icon';
import { Spinner } from './Spinner';

const VISIBLE_MS = 3200;
const ICON_SIZE = 20;

/**
 * Draws the toasts of the app, at the top of the screen. Mounted once, in
 * the root layout, inside the gesture handler root.
 *
 * Toasts are managed by sonner-native (queue, stacking, swipe up to dismiss).
 * This component only dresses them in the Dunkey tokens. Anywhere in the app,
 * including stores and services, call `toast.success`, `toast.info` or
 * `toast.error` from 'sonner-native':
 *  - `success`: something worked (a card saved, a picture painted).
 *  - `info`: a calm notice that is not a failure (a service is busy, wait).
 *  - `error`: a real failure. The only toast that uses the danger colour.
 */
export const ToastHost = () => {
  const { colors, shadows, isDark } = useTheme();

  return (
    <Toaster
      position="top-center"
      theme={isDark ? 'dark' : 'light'}
      duration={VISIBLE_MS}
      visibleToasts={2}
      swipeToDismissDirection="up"
      icons={{
        success: <Icon as={CircleCheck} size={ICON_SIZE} color="success" />,
        info: <Icon as={Info} size={ICON_SIZE} color="ink" />,
        warning: <Icon as={Clock} size={ICON_SIZE} color="inkMuted" />,
        error: <Icon as={CircleAlert} size={ICON_SIZE} color="danger" />,
        loading: <Spinner />,
      }}
      toastOptions={{
        style: {
          backgroundColor: colors.surface0,
          borderRadius: radius.lg,
          borderWidth: 1,
          borderColor: colors.line,
          boxShadow: shadows.glass,
          paddingHorizontal: space[4],
          paddingVertical: space[3],
        },
        titleStyle: {
          fontFamily: fonts.bold,
          fontSize: typography.label.fontSize,
          lineHeight: typography.label.lineHeight,
          color: colors.ink,
        },
        descriptionStyle: {
          fontFamily: fonts.medium,
          fontSize: typography.caption.fontSize + 1,
          lineHeight: typography.caption.lineHeight + 2,
          color: colors.inkMuted,
        },
      }}
    />
  );
};
