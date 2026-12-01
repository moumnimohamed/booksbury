import type { ReactNode } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { ListGroup, ListRow } from '@/components/ui/ListRow';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { useReaderStyle } from '@/hooks/useReaderStyle';
import {
  READER_FONT_SIZES,
  READER_PAGES,
  useSettingsStore,
  type ReaderPrefs,
} from '@/store/settingsStore';
import { useTheme } from '@/theme';
import type { Audiobook } from '@/types/audiobook';

import type { BookSheetKind } from './BookSheets';

const FONTS: { key: ReaderPrefs['font']; label: string }[] = [
  { key: 'sans', label: 'Sans' },
  { key: 'serif', label: 'Serif' },
  { key: 'legible', label: 'Legible' },
];

const SPACINGS = [
  { key: 'compact', label: 'Compact' },
  { key: 'normal', label: 'Normal' },
  { key: 'relaxed', label: 'Relaxed' },
] as const;

const MARGINS = [
  { key: 'narrow', label: 'Narrow' },
  { key: 'normal', label: 'Normal' },
  { key: 'wide', label: 'Wide' },
] as const;

const ALIGNS = [
  { key: 'left', label: 'Left' },
  { key: 'justify', label: 'Justify' },
] as const;

const PAGE_LABELS: Record<ReaderPrefs['page'], string> = { auto: 'Auto', white: 'White', beige: 'Beige', dark: 'Dark' };

function Section({ title, children }: { title: string; children: ReactNode }) {
  const { spacing } = useTheme();
  return (
    <View style={{ gap: spacing.sm }}>
      <AppText variant="caption" color="textSecondary">
        {title}
      </AppText>
      {children}
    </View>
  );
}

type ReaderMenuSheetProps = {
  book: Audiobook;
  /** Swaps the sheet content to the chapter list or the book options. */
  onOpen: (kind: BookSheetKind) => void;
};

/**
 * The reader's "…" menu: the chapter list, the text settings (like the "Aa"
 * panel of e-book apps) and the book options. Text changes apply live to the
 * page behind the sheet.
 */
export function ReaderMenuSheet({ book, onOpen }: ReaderMenuSheetProps) {
  const { colors, dimensions, radius, spacing, typography } = useTheme();
  const prefs = useSettingsStore((state) => state.reader);
  const setReader = useSettingsStore((state) => state.setReader);
  const resetReader = useSettingsStore((state) => state.resetReader);
  const { page, text } = useReaderStyle();

  const sizeIndex = READER_FONT_SIZES.indexOf(prefs.fontSize);
  const step = (delta: number): void => {
    const next = READER_FONT_SIZES[Math.min(Math.max(sizeIndex + delta, 0), READER_FONT_SIZES.length - 1)];
    setReader({ fontSize: next });
  };

  const families = {
    sans: typography.families.body,
    serif: typography.families.readingSerif,
    legible: typography.families.readingLegible,
  } as const;
  // "Auto" shows the app background: the page follows the app theme.
  const pageColors = { auto: colors.background, white: colors.readerWhite, beige: colors.readerBeige, dark: colors.readerDark } as const;

  const sizeButton = (label: string, delta: number, fontSize: number) => (
    <Pressable
      onPress={() => step(delta)}
      disabled={delta < 0 ? sizeIndex <= 0 : sizeIndex >= READER_FONT_SIZES.length - 1}
      accessibilityRole="button"
      accessibilityLabel={delta < 0 ? 'Smaller text' : 'Larger text'}
      style={({ pressed }) => ({
        flex: 1,
        height: dimensions.button.height,
        borderRadius: radius.pill,
        backgroundColor: colors.surface,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.7 : 1,
      })}>
      <AppText style={{ fontFamily: families[prefs.font], fontSize, lineHeight: fontSize * 1.3 }}>{label}</AppText>
    </Pressable>
  );

  return (
    <ScrollView
      style={{ flexGrow: 0 }}
      contentContainerStyle={{ padding: spacing.screen, paddingTop: spacing.md, paddingBottom: spacing.xl, gap: spacing.xl }}>
        <ListGroup>
          <ListRow icon="search" title="Search in text" onPress={() => onOpen('search')} />
          <ListRow icon="list" title="Chapters" value={String(book.chapters.length)} onPress={() => onOpen('chapters')} />
        </ListGroup>

        <View style={{ gap: spacing.lg }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <AppText variant="title" accessibilityRole="header">
              Text
            </AppText>
            <Pressable onPress={resetReader} hitSlop={10} accessibilityRole="button">
              <AppText variant="body" color="accent">
                Reset
              </AppText>
            </Pressable>
          </View>

          <Section title="Typeface">
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              {FONTS.map((font) => {
                const selected = prefs.font === font.key;
                return (
                  <Pressable
                    key={font.key}
                    onPress={() => setReader({ font: font.key })}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                    accessibilityLabel={font.label}
                    style={{
                      flex: 1,
                      paddingVertical: spacing.md,
                      borderRadius: radius.md,
                      backgroundColor: selected ? colors.primary : colors.surface,
                      alignItems: 'center',
                      gap: spacing.xxs,
                    }}>
                    <AppText
                      color={selected ? 'textOnPrimary' : 'textPrimary'}
                      style={{ fontFamily: families[font.key], fontSize: 24, lineHeight: 32 }}>
                      Aa
                    </AppText>
                    <AppText variant="caption" color={selected ? 'textOnPrimary' : 'textSecondary'}>
                      {font.label}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>
          </Section>

          <Section title={`Size · ${prefs.fontSize}`}>
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              {sizeButton('A', -1, 14)}
              {sizeButton('A', 1, 22)}
            </View>
          </Section>

          <Section title="Line spacing">
            <SegmentedControl options={SPACINGS} selected={prefs.spacing} onSelect={(spacing) => setReader({ spacing })} />
          </Section>

          <Section title="Margins">
            <SegmentedControl options={MARGINS} selected={prefs.margins} onSelect={(margins) => setReader({ margins })} />
          </Section>

          <Section title="Alignment">
            <SegmentedControl options={ALIGNS} selected={prefs.align} onSelect={(align) => setReader({ align })} />
          </Section>

          <Section title="Page">
            <View style={{ flexDirection: 'row', gap: spacing.lg }}>
              {READER_PAGES.map((key) => {
                const selected = prefs.page === key;
                return (
                  <Pressable
                    key={key}
                    onPress={() => setReader({ page: key })}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                    accessibilityLabel={`${PAGE_LABELS[key]} page`}
                    style={{ alignItems: 'center', gap: spacing.xs }}>
                    <View
                      style={{
                        width: dimensions.roundButton,
                        height: dimensions.roundButton,
                        borderRadius: radius.pill,
                        backgroundColor: pageColors[key],
                        borderWidth: selected ? 3 : 1,
                        borderColor: selected ? colors.accent : colors.border,
                      }}
                    />
                    <AppText variant="caption" color={selected ? 'textPrimary' : 'textSecondary'}>
                      {PAGE_LABELS[key]}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>
          </Section>

          {/* A sample line shows the result without closing the sheet. */}
          <View style={{ padding: spacing.lg, borderRadius: radius.md, backgroundColor: page.background }}>
            <Text style={text}>
              Call me Ishmael.{' '}
              <Text style={{ backgroundColor: page.highlightBackground, color: page.highlightText }}>
                Some years ago, never mind how long precisely,
              </Text>{' '}
              I thought I would sail about a little.
            </Text>
          </View>
        </View>

        <ListGroup>
          <ListRow icon="more-horizontal" title="Book options" onPress={() => onOpen('options')} />
        </ListGroup>
    </ScrollView>
  );
}
