import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { usesLiquidGlass } from '@/constants/glass';
import { useTheme } from '@/hooks/useTheme';

type ScreenProps = {
  children: ReactNode;
  /** A `ScreenHeader`. On iOS 26 it becomes the native header, which already clears the status bar. */
  header?: ReactNode;
  /**
   * Keeps content above the home indicator. Turn it off on tab screens and
   * screens that end with a floating bar, which handle the bottom themselves.
   */
  safeBottom?: boolean;
  /** A background that does not follow the theme: the reader's page colour. */
  backgroundColor?: string;
  style?: StyleProp<ViewStyle>;
};

/** The root of every screen: the `surface0` background and the safe areas. */
export const Screen = ({ children, header, safeBottom = true, backgroundColor, style }: ScreenProps) => {
  const { colors } = useTheme();
  const hasNativeHeader = usesLiquidGlass && !!header;
  const edges: Edge[] = ['left', 'right'];
  if (!hasNativeHeader) edges.push('top');
  if (safeBottom) edges.push('bottom');

  return (
    <SafeAreaView edges={edges} style={[{ flex: 1, backgroundColor: backgroundColor ?? colors.surface0 }, style]}>
      {header}
      {children}
    </SafeAreaView>
  );
};
