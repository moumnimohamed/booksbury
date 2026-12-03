import Check from 'lucide-react-native/icons/check';
import Ellipsis from 'lucide-react-native/icons/ellipsis';
import List from 'lucide-react-native/icons/list';
import Search from 'lucide-react-native/icons/search';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text as PageText, View } from 'react-native';

import { OptionRows } from '@/components/audiobook/OptionRows';
import { Box } from '@/components/ui/Box';
import { Button } from '@/components/ui/Button';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Tap } from '@/components/ui/Tap';
import { Text } from '@/components/ui/Text';
import { useAudience } from '@/hooks/useAudience';
import { useReaderStyle } from '@/hooks/useReaderStyle';
import { useTheme } from '@/hooks/useTheme';
import { READER_FONT_SIZES, READER_PAGES, useSettingsStore, type ReaderPrefs } from '@/store/settingsStore';
import { fonts, radius, readerPages, sizes, space } from '@/theme/tokens';
import type { Audiobook } from '@/types/audiobook';

import type { BookSheetKind } from './useBookSheets';

const FONTS: { key: ReaderPrefs['font']; label: string; family: string }[] = [
  { key: 'sans', label: 'Sans', family: fonts.medium },
  { key: 'serif', label: 'Serif', family: fonts.readingSerif },
  { key: 'legible', label: 'Legible', family: fonts.readingLegible },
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

const SWATCH_SIZE = 48;
const SWATCH_CHECK = 20;

const styles = StyleSheet.create({
  // The sheet is as tall as its content, up to its own limit: the menu shrinks and scrolls inside it.
  list: { flexGrow: 0 },
  content: { gap: space[5], paddingHorizontal: space[4], paddingTop: space[2], paddingBottom: space[5] },
  typeface: { flex: 1, alignItems: 'center', paddingVertical: space[3], borderWidth: 2 },
  swatchOption: { alignItems: 'center', gap: space[1] },
  swatch: { width: SWATCH_SIZE, height: SWATCH_SIZE, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
  sample: { padding: space[4], borderRadius: radius.md, borderWidth: 1 },
});

const Section = ({ title, children }: { title: string; children: ReactNode }) => {
  return (
    <Box gap={2}>
      <Text variant="label" color="inkMuted">
        {title}
      </Text>
      {children}
    </Box>
  );
};

type ReaderMenuSheetProps = {
  book: Audiobook;
  /** Swaps the sheet content to the search, the chapter list or the book options. */
  onOpen: (kind: BookSheetKind) => void;
};

/**
 * The text menu of the player: search in text, the chapter list, the text
 * settings (like the "Aa" panel of e-book apps) and the book options. Text
 * changes apply live to the page behind the sheet.
 */
export const ReaderMenuSheet = ({ book, onOpen }: ReaderMenuSheetProps) => {
  const { colors } = useTheme();
  const { touch } = useAudience();
  const prefs = useSettingsStore((state) => state.reader);
  const setReader = useSettingsStore((state) => state.setReader);
  const resetReader = useSettingsStore((state) => state.resetReader);
  const { page, text } = useReaderStyle();

  const sizeIndex = READER_FONT_SIZES.indexOf(prefs.fontSize);
  const handleFontSizeStep = (delta: number): void => {
    const next = READER_FONT_SIZES[Math.min(Math.max(sizeIndex + delta, 0), READER_FONT_SIZES.length - 1)];
    setReader({ fontSize: next });
  };
  const family = FONTS.find((font) => font.key === prefs.font)?.family ?? fonts.medium;
  // "Auto" shows the app's own background and ink: the page follows the app theme.
  const swatches: Record<ReaderPrefs['page'], { background: string; text: string }> = {
    auto: { background: colors.surface0, text: colors.ink },
    white: readerPages.white,
    beige: readerPages.beige,
    dark: readerPages.dark,
  };

  return (
    <ScrollView style={styles.list} contentContainerStyle={styles.content}>
      <OptionRows
        items={[
          { icon: Search, title: 'Search in text', hasChevron: true, onPress: () => onOpen('search') },
          { icon: List, title: 'Chapters', value: String(book.chapters.length), hasChevron: true, onPress: () => onOpen('chapters') },
        ]}
      />

      <Box gap={4}>
        <Box row align="center" justify="between">
          <Text variant="title" accessibilityRole="header">
            Text
          </Text>
          <Button variant="ghost" size="sm" label="Reset" accessibilityLabel="Reset the text settings" onPress={resetReader} />
        </Box>

        <Section title="Typeface">
          <Box row gap={2}>
            {FONTS.map((font) => {
              const isChosen = prefs.font === font.key;
              return (
                <Tap
                  key={font.key}
                  onPress={() => setReader({ font: font.key })}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: isChosen }}
                  accessibilityLabel={font.label}
                  bg={isChosen ? 'surface0' : 'surface100'}
                  radius="md"
                  style={[styles.typeface, { borderColor: isChosen ? colors.ink : colors.transparent }]}>
                  <Text variant="title" style={{ fontFamily: font.family }}>
                    Aa
                  </Text>
                  <Text variant="caption" color={isChosen ? 'ink' : 'inkMuted'}>
                    {font.label}
                  </Text>
                </Tap>
              );
            })}
          </Box>
        </Section>

        <Section title={`Size · ${prefs.fontSize}`}>
          <Box row gap={2}>
            <Tap
              flex
              center
              bg="surface100"
              pressedBg="surface200"
              radius="md"
              disabled={sizeIndex <= 0}
              onPress={() => handleFontSizeStep(-1)}
              accessibilityLabel="Smaller text"
              style={{ height: touch }}>
              <Text variant="label" style={{ fontFamily: family }}>
                A
              </Text>
            </Tap>
            <Tap
              flex
              center
              bg="surface100"
              pressedBg="surface200"
              radius="md"
              disabled={sizeIndex >= READER_FONT_SIZES.length - 1}
              onPress={() => handleFontSizeStep(1)}
              accessibilityLabel="Larger text"
              style={{ height: touch }}>
              <Text variant="title" style={{ fontFamily: family }}>
                A
              </Text>
            </Tap>
          </Box>
        </Section>

        <Section title="Line spacing">
          <SegmentedControl options={SPACINGS} value={prefs.spacing} onChange={(spacing) => setReader({ spacing })} />
        </Section>
        <Section title="Margins">
          <SegmentedControl options={MARGINS} value={prefs.margins} onChange={(margins) => setReader({ margins })} />
        </Section>
        <Section title="Alignment">
          <SegmentedControl options={ALIGNS} value={prefs.align} onChange={(align) => setReader({ align })} />
        </Section>

        <Section title="Page">
          <Box row gap={4}>
            {READER_PAGES.map((key) => {
              const isChosen = prefs.page === key;
              return (
                <Tap
                  key={key}
                  onPress={() => setReader({ page: key })}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: isChosen }}
                  accessibilityLabel={`${PAGE_LABELS[key]} page`}
                  style={styles.swatchOption}>
                  <View
                    style={[
                      styles.swatch,
                      { backgroundColor: swatches[key].background, borderWidth: isChosen ? 2 : 1, borderColor: isChosen ? colors.ink : colors.lineStrong },
                    ]}>
                    {isChosen && <Check size={SWATCH_CHECK} color={swatches[key].text} strokeWidth={sizes.iconStroke} />}
                  </View>
                  <Text variant="caption" color={isChosen ? 'ink' : 'inkMuted'}>
                    {PAGE_LABELS[key]}
                  </Text>
                </Tap>
              );
            })}
          </Box>
        </Section>

        {/* A sample line shows the result without closing the sheet. */}
        <View style={[styles.sample, { backgroundColor: page.background, borderColor: colors.line }]}>
          <PageText style={text}>
            Call me Ishmael. <PageText style={{ color: page.text }}>Some years ago, never mind how long precisely,</PageText> I thought I would sail about
            a little.
          </PageText>
        </View>
      </Box>

      <OptionRows items={[{ icon: Ellipsis, title: 'Book options', hasChevron: true, onPress: () => onOpen('options') }]} />
    </ScrollView>
  );
};
