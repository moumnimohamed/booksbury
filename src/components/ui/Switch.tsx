import { Switch as NativeSwitch } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

type SwitchProps = {
  value: boolean;
  onValueChange: (value: boolean) => void;
  accessibilityLabel: string;
};

/** The system switch. "On" uses `success`, one of the two functional colours. */
export const Switch = ({ value, onValueChange, accessibilityLabel }: SwitchProps) => {
  const { colors } = useTheme();
  return (
    <NativeSwitch
      value={value}
      onValueChange={onValueChange}
      accessibilityLabel={accessibilityLabel}
      trackColor={{ false: colors.surface200, true: colors.success }}
      thumbColor="#ffffff"
      ios_backgroundColor={colors.surface200}
    />
  );
};
