import { useMemo } from 'react';
import type { TextStyle } from 'react-native';

import { useSettingsStore, type ReaderPrefs } from '@/store/settingsStore';
import { darkColors, fonts, lightColors, readerPages } from '@/theme/tokens';

import { useTheme } from './useTheme';

/** Colors of the reading page. They depend on the page chosen in the reader, not on the app theme. */
export type ReaderPage = {
  background: string;
  /** The sentence being spoken. */
  text: string;
  /** Everything else on the page: what was read and what comes next. */
  muted: string;
  /** Background of text being selected for a flashcard (`sun-200`). */
  selection: string;
  /** Underline of words already saved as flashcards (`sun-300`). */
  savedUnderline: string;
  isDark: boolean;
};

const LINE_HEIGHT: Record<ReaderPrefs['spacing'], number> = { compact: 1.4, normal: 1.67, relaxed: 1.9 };
const MARGIN: Record<ReaderPrefs['margins'], number> = { narrow: 8, normal: 16, wide: 40 };
const FAMILY: Record<ReaderPrefs['font'], string> = {
  sans: fonts.medium,
  serif: fonts.readingSerif,
  legible: fonts.readingLegible,
};

/**
 * Font, size, spacing, margins and page colors chosen in the reader's text
 * settings. The defaults give the `reading` style of DESIGN.md (18 / 30).
 */
export const useReaderStyle = (): { prefs: ReaderPrefs; text: TextStyle; page: ReaderPage; margin: number } => {
  const prefs = useSettingsStore((state) => state.reader);
  const { isDark: isAppDark } = useTheme();

  return useMemo(() => {
    const themePage = isAppDark ? 'dark' : 'white';
    const pickedPage = prefs.page === 'auto' ? themePage : prefs.page;
    // Under the red filter a light page would turn bright red: the page is black instead.
    const chosen = readerPages[prefs.isRedFilterOn ? 'black' : pickedPage];
    const palette = chosen.isDark ? darkColors : lightColors;
    const page: ReaderPage = {
      background: chosen.background,
      text: chosen.text,
      muted: chosen.muted,
      selection: palette.sun200,
      savedUnderline: palette.sun300,
      isDark: chosen.isDark,
    };
    const text: TextStyle = {
      fontFamily: FAMILY[prefs.font],
      fontSize: prefs.fontSize,
      lineHeight: Math.round(prefs.fontSize * LINE_HEIGHT[prefs.spacing]),
      textAlign: prefs.align,
      color: page.muted,
    };
    return { prefs, text, page, margin: MARGIN[prefs.margins] };
  }, [prefs, isAppDark]);
};
