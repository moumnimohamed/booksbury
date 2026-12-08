import type { SFSymbol } from 'expo-symbols';
import { Stack } from 'expo-router';
import type { ParseKeys } from 'i18next';
import type { LucideIcon } from 'lucide-react-native';
import ArrowLeft from 'lucide-react-native/icons/arrow-left';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import X from 'lucide-react-native/icons/x';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { usesLiquidGlass } from '@/constants/glass';
import { useAudience } from '@/hooks/useAudience';
import { useGoBack } from '@/hooks/useGoBack';
import { useTheme } from '@/hooks/useTheme';
import { fonts, space } from '@/theme/tokens';

import { IconButton } from './IconButton';
import { Text } from './Text';

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingHorizontal: space[4], paddingTop: space[2], paddingBottom: space[3] },
  actions: { flexDirection: 'row', gap: space[2] },
});

type Leading = 'back' | 'close' | 'collapse' | 'none';

const LEADING = {
  back: { icon: ArrowLeft, sf: 'chevron.left', label: 'common.back' },
  close: { icon: X, sf: 'xmark', label: 'common.close' },
  collapse: { icon: ChevronDown, sf: 'chevron.down', label: 'common.close' },
} as const satisfies Record<Exclude<Leading, 'none'>, { icon: LucideIcon; sf: SFSymbol; label: ParseKeys }>;

export type HeaderAction = {
  icon: LucideIcon;
  /** SF Symbol for the native header button on iOS 26. */
  sf: SFSymbol;
  label: string;
  onPress: () => void;
};

type ScreenHeaderProps = {
  title?: string;
  /** The left button: `back` on pushed screens, `close` on modals, `collapse` on slide-up pages. */
  leading?: Leading;
  /** Replaces the default action of the left button, which goes back. */
  onLeading?: () => void;
  /** Buttons on the right. Keep it to one or two. */
  actions?: HeaderAction[];
  /** Colours of a page that does not follow the theme (the reader). */
  tint?: { background: string; text: string };
};

/**
 * The header of a screen, given to `Screen` through its `header` prop.
 * On iOS 26 it configures the native header and its Liquid Glass buttons.
 * Elsewhere it draws the title between round neutral buttons.
 */
export const ScreenHeader = ({ title, leading = 'back', onLeading, actions = [], tint }: ScreenHeaderProps) => {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { touch } = useAudience();
  const goBack = useGoBack();
  const handleLeading = onLeading ?? goBack;
  const leadingButton = leading === 'none' ? null : LEADING[leading];

  if (usesLiquidGlass) {
    const background = tint?.background ?? colors.surface0;
    const text = tint?.text ?? colors.ink;
    return (
      <>
        <Stack.Screen
          options={{
            headerShown: true,
            title: title ?? '',
            headerShadowVisible: false,
            headerBackButtonDisplayMode: 'minimal',
            headerBackVisible: leading === 'back',
            headerStyle: { backgroundColor: background },
            headerTintColor: text,
            headerTitleStyle: { fontFamily: fonts.bold, color: text },
          }}
        />
        {/* A pushed screen keeps the system back button. Modals and slide-up pages need their own. */}
        {!!leadingButton && leading !== 'back' && (
          <Stack.Toolbar placement="left">
            <Stack.Toolbar.Button icon={leadingButton.sf} onPress={handleLeading} accessibilityLabel={t(leadingButton.label)} />
          </Stack.Toolbar>
        )}
        {actions.length > 0 && (
          <Stack.Toolbar placement="right">
            {actions.map((action) => (
              <Stack.Toolbar.Button key={action.label} icon={action.sf} onPress={action.onPress} accessibilityLabel={action.label} />
            ))}
          </Stack.Toolbar>
        )}
      </>
    );
  }

  // Keeps the title centred when one side has fewer buttons than the other.
  const sideWidth = Math.max(leadingButton ? 1 : 0, actions.length) * touch + Math.max(0, actions.length - 1) * space[2];

  return (
    <View style={styles.bar}>
      <View style={{ width: sideWidth }}>
        {!!leadingButton && <IconButton icon={leadingButton.icon} accessibilityLabel={t(leadingButton.label)} onPress={handleLeading} />}
      </View>
      <Text variant="label" flex align="center" numberOfLines={1} accessibilityRole="header" style={tint ? { color: tint.text } : undefined}>
        {title ?? ''}
      </Text>
      <View style={[styles.actions, { width: sideWidth, justifyContent: 'flex-end' }]}>
        {actions.map((action) => (
          <IconButton key={action.label} icon={action.icon} accessibilityLabel={action.label} onPress={action.onPress} />
        ))}
      </View>
    </View>
  );
};
