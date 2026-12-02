import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

type DividerProps = {
  /** Left inset, to line up with the text of a row that starts with an icon. */
  inset?: number;
};

/** A hairline in the `line` token. */
export const Divider = ({ inset = 0 }: DividerProps) => {
  const { colors } = useTheme();
  return <View style={{ height: StyleSheet.hairlineWidth, marginLeft: inset, backgroundColor: colors.line }} />;
};
