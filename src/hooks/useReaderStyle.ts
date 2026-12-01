import { useMemo } from 'react';
import type { TextStyle } from 'react-native';

import { useSettingsStore, type ReaderPrefs } from '@/store/settingsStore';
import { useTheme, type ColorToken } from '@/theme';

/** Colors of the reading page. They do not depend on the app theme, only on the page chosen. */
export type ReaderPage = {
  background: string;
  text: string;
  /** Token for secondary text on this page. */
  muted: ColorToken;
  /** Token for primary text on this page. */
  textToken: ColorToken;
  /** The line being spoken. */
  highlightBackground: string;
  highlightText: string;
  /** Lines selected for a flashcard. */
  selection: string;
  dark: boolean;
};

const LINE_HEIGHT: Record<ReaderPrefs['spacing'], number> = { compact: 1.4, normal: 1.65, relaxed: 1.9 };

/** Font, size, spacing, margins and page colors chosen in the reader's text settings. */
export function useReaderStyle(): { prefs: ReaderPrefs; text: TextStyle; page: ReaderPage; margin: number } {
  const prefs = useSettingsStore((state) => state.reader);
  const { colors, scheme, spacing, typography } = useTheme();

  return useMemo(() => {
    const families = {
      sans: typography.families.body,
      serif: typography.families.readingSerif,
      legible: typography.families.readingLegible,
    } as const;

    // "Auto" follows the app theme.
    const pageName = prefs.page === 'auto' ? scheme : prefs.page;
    const dark = pageName === 'dark';
    const background = { white: colors.readerWhite, beige: colors.readerBeige, dark: colors.readerDark }[pageName];
    const page: ReaderPage = {
      background,
      text: dark ? colors.readerDarkText : colors.readerInk,
      textToken: dark ? 'readerDarkText' : 'readerInk',
      muted: dark ? 'readerMutedOnDark' : 'readerMuted',
      // Black with white text on light pages, inverted on the dark page so it still stands out.
      highlightBackground: dark ? colors.readerDarkText : colors.readerInk,
      highlightText: dark ? colors.readerInk : colors.readerWhite,
      selection: dark ? colors.readerSelectionOnDark : colors.readerSelection,
      dark,
    };

    const text: TextStyle = {
      fontFamily: families[prefs.font],
      fontSize: prefs.fontSize,
      lineHeight: Math.round(prefs.fontSize * LINE_HEIGHT[prefs.spacing]),
      textAlign: prefs.align,
      color: page.text,
    };

    const margin = { narrow: spacing.sm, normal: spacing.screen, wide: spacing.xxl + spacing.sm }[prefs.margins];
    return { prefs, text, page, margin };
  }, [prefs, colors, scheme, spacing, typography]);
}
