import { useMemo } from 'react';
import type { TextStyle } from 'react-native';

import { fontFamilies, readerColors } from '@/constants/readerColors';
import { useSettingsStore, type ReaderPrefs } from '@/store/settingsStore';

import { useIsDark } from './useThemeColor';

/** Colors of the reading page. They do not depend on the app theme, only on the page chosen. */
export type ReaderPage = {
  background: string;
  text: string;
  muted: string;
  /** The line being spoken. */
  highlightBackground: string;
  highlightText: string;
  /** Lines selected for a flashcard. */
  selection: string;
  dark: boolean;
};

const LINE_HEIGHT: Record<ReaderPrefs['spacing'], number> = { compact: 1.4, normal: 1.65, relaxed: 1.9 };
const MARGIN: Record<ReaderPrefs['margins'], number> = { narrow: 8, normal: 16, wide: 40 };
const FAMILY: Record<ReaderPrefs['font'], string> = {
  sans: fontFamilies.body,
  serif: fontFamilies.reading,
  legible: fontFamilies.legible,
};

/** Font, size, spacing, margins and page colors chosen in the reader's text settings. */
export function useReaderStyle(): { prefs: ReaderPrefs; text: TextStyle; page: ReaderPage; margin: number } {
  const prefs = useSettingsStore((state) => state.reader);
  const appDark = useIsDark();

  return useMemo(() => {
    // "Auto" follows the app theme.
    const pageName = prefs.page === 'auto' ? (appDark ? 'dark' : 'white') : prefs.page;
    const dark = pageName === 'dark';
    const page: ReaderPage = {
      background: { white: readerColors.white, beige: readerColors.beige, dark: readerColors.dark }[pageName],
      text: dark ? readerColors.darkText : readerColors.ink,
      muted: dark ? readerColors.mutedOnDark : readerColors.muted,
      // Black with white text on light pages, inverted on the dark page so it still stands out.
      highlightBackground: dark ? readerColors.darkText : readerColors.ink,
      highlightText: dark ? readerColors.ink : readerColors.white,
      selection: dark ? readerColors.selectionOnDark : readerColors.selection,
      dark,
    };
    const text: TextStyle = {
      fontFamily: FAMILY[prefs.font],
      fontSize: prefs.fontSize,
      lineHeight: Math.round(prefs.fontSize * LINE_HEIGHT[prefs.spacing]),
      textAlign: prefs.align,
      color: page.text,
    };
    return { prefs, text, page, margin: MARGIN[prefs.margins] };
  }, [prefs, appDark]);
}
