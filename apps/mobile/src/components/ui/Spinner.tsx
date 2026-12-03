import { ActivityIndicator } from 'react-native';

import { useTheme } from '@/hooks/useTheme';
import type { ColorName } from '@/theme/tokens';

type SpinnerProps = {
  color?: ColorName;
  size?: 'small' | 'large';
};

export const Spinner = ({ color = 'inkMuted', size = 'small' }: SpinnerProps) => {
  const { colors } = useTheme();
  return <ActivityIndicator color={colors[color]} size={size} />;
};
