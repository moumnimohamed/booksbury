import type { ParseKeys } from 'i18next';
import Check from 'lucide-react-native/icons/check';
import Ellipsis from 'lucide-react-native/icons/ellipsis';
import List from 'lucide-react-native/icons/list';
import Search from 'lucide-react-native/icons/search';
import type { ReactNode } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { StyleSheet, Text as PageText, View } from 'react-native';

import { OptionRows } from '@/components/audiobook/OptionRows';
import { RedFilter } from '@/components/player/RedFilter';
import { Box } from '@/components/ui/Box';
import { Button } from '@/components/ui/Button';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { SheetScrollView } from '@/components/ui/SheetScrollView';
import { Switch } from '@/components/ui/Switch';
import { Tap } from '@/components/ui/Tap';
import { Text } from '@/components/ui/Text';
import { useAudience } from '@/hooks/useAudience';
import { useReaderStyle } from '@/hooks/useReaderStyle';
import { useTheme } from '@/hooks/useTheme';
import { READER_FONT_SIZES, READER_PAGES, useSettingsStore, type ReaderPrefs } from '@/store/settingsStore';
import { fonts, radius, readerPages, sizes, space } from '@/theme/tokens';
import type { Audiobook } from '@/types/audiobook';

import type { BookSheetKind } from './useBookSheets';

const FONTS = [
  { key: 'sans', label: 'book.fontSans', family: fonts.medium },
  { key: 'serif', label: 'book.fontSerif', family: fonts.readingSerif },
  { key: 'legible', label: 'book.fontLegible', family: fonts.readingLegible },
] as const satisfies readonly { key: ReaderPrefs['font']; label: ParseKeys; family: string }[];

const SPACINGS = [
  { key: 'compact', label: 'book.spacingCompact' },
  { key: 'normal', label: 'book.spacingNormal' },
  { key: 'relaxed', label: 'book.spacingRelaxed' },
] as const;

const MARGINS = [
  { key: 'narrow', label: 'book.marginNarrow' },
  { key: 'normal', label: 'book.marginNormal' },
  { key: 'wide', label: 'book.marginWide' },
] as const;

const ALIGNS = [
  { key: 'left', label: 'book.alignLeft' },
  { key: 'justify', label: 'book.alignJustify' },
] as const;

const PAGE_LABELS = {
  auto: 'book.pageAuto',
  white: 'book.pageWhite',
  beige: 'book.pageBeige',
  dark: 'book.pageDark',
  black: 'book.pageBlack',
} as const satisfies Record<ReaderPrefs['page'], ParseKeys>;

/** What screen readers say for a page colour: "White page". */
const PAGE_SPOKEN_LABELS = {
  auto: 'book.pageAutoLabel',
  white: 'book.pageWhiteLabel',
  beige: 'book.pageBeigeLabel',
  dark: 'book.pageDarkLabel',
  black: 'book.pageBlackLabel',
} as const satisfies Record<ReaderPrefs['page'], ParseKeys>;

const SWATCH_SIZE = 48;
const SWATCH_CHECK = 20;

const styles = StyleSheet.create({
  // The sheet is as tall as its content, up to its own limit: the menu shrinks and scrolls inside it.
  list: { flexGrow: 0 },
  content: { gap: space[5], paddingHorizontal: space[4], paddingTop: space[2], paddingBottom: space[5] },
  typeface: { flex: 1, alignItems: 'center', paddingVertical: space[3], borderWidth: 2 },
  swatchOption: { alignItems: 'center', gap: space[1] },
  swatch: { width: SWATCH_SIZE, height: SWATCH_SIZE, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
  sample: { padding: space[4], borderRadius: radius.md, borderWidth: 1, overflow: 'hidden' },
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
  /** Without a book (the read-aloud screen), only the text settings are shown. */
  book?: Audiobook;
  /** Swaps the sheet content to the search, the chapter list or the book options. */
  onOpen?: (kind: BookSheetKind) => void;
};

/**
 * The text menu of the player: search in text, the chapter list, the text
 * settings (like the "Aa" panel of e-book apps) and the book options. Text
 * changes apply live to the page behind the sheet.
 */
export const ReaderMenuSheet = ({ book, onOpen }: ReaderMenuSheetProps) => {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { touch } = useAudience();
  const prefs = useSettingsStore((state) => state.reader);
  const setReader = useSettingsStore((state) => state.setReader);
  const resetReader = useSettingsStore((state) => state.resetReader);
  const { page, text } = useReaderStyle();
  const bookMenu = book && onOpen ? { book, onOpen } : null;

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
    black: readerPages.black,
  };

  return (
    <SheetScrollView style={styles.list} contentContainerStyle={styles.content}>
      {!!bookMenu && (
        <OptionRows
          items={[
            { icon: Search, title: t('book.searchInText'), hasChevron: true, onPress: () => bookMenu.onOpen('search') },
            {
              icon: List,
              title: t('book.chaptersTitle'),
              value: String(bookMenu.book.chapters.length),
              hasChevron: true,
              onPress: () => bookMenu.onOpen('chapters'),
            },
          ]}
        />
      )}

      <Box gap={4}>
        <Box row align="center" justify="between">
          <Text variant="title" accessibilityRole="header">
            {t('book.textTitle')}
          </Text>
          <Button variant="ghost" size="sm" label={t('book.reset')} accessibilityLabel={t('book.resetTextSettings')} onPress={resetReader} />
        </Box>

        <Section title={t('book.typeface')}>
          <Box row gap={2}>
            {FONTS.map((font) => {
              const isChosen = prefs.font === font.key;
              return (
                <Tap
                  key={font.key}
                  onPress={() => setReader({ font: font.key })}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: isChosen }}
                  accessibilityLabel={t(font.label)}
                  bg={isChosen ? 'surface0' : 'surface100'}
                  radius="md"
                  style={[styles.typeface, { borderColor: isChosen ? colors.ink : colors.transparent }]}>
                  <Text variant="title" style={{ fontFamily: font.family }}>
                    Aa
                  </Text>
                  <Text variant="caption" color={isChosen ? 'ink' : 'inkMuted'}>
                    {t(font.label)}
                  </Text>
                </Tap>
              );
            })}
          </Box>
        </Section>

        <Section title={t('book.sizeLabel', { size: prefs.fontSize })}>
          <Box row gap={2}>
            <Tap
              flex
              center
              bg="surface100"
              pressedBg="surface200"
              radius="md"
              disabled={sizeIndex <= 0}
              onPress={() => handleFontSizeStep(-1)}
              accessibilityLabel={t('book.smallerText')}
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
              accessibilityLabel={t('book.largerText')}
              style={{ height: touch }}>
              <Text variant="title" style={{ fontFamily: family }}>
                A
              </Text>
            </Tap>
          </Box>
        </Section>

        <Section title={t('book.lineSpacing')}>
          <SegmentedControl
            options={SPACINGS.map((option) => ({ key: option.key, label: t(option.label) }))}
            value={prefs.spacing}
            onChange={(spacing) => setReader({ spacing })}
          />
        </Section>
        <Section title={t('book.margins')}>
          <SegmentedControl
            options={MARGINS.map((option) => ({ key: option.key, label: t(option.label) }))}
            value={prefs.margins}
            onChange={(margins) => setReader({ margins })}
          />
        </Section>
        <Section title={t('book.alignment')}>
          <SegmentedControl
            options={ALIGNS.map((option) => ({ key: option.key, label: t(option.label) }))}
            value={prefs.align}
            onChange={(align) => setReader({ align })}
          />
        </Section>

        <Section title={t('book.page')}>
          <Box row gap={2} justify="between">
            {READER_PAGES.map((key) => {
              const isChosen = prefs.page === key;
              return (
                <Tap
                  key={key}
                  onPress={() => setReader({ page: key })}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: isChosen }}
                  accessibilityLabel={t(PAGE_SPOKEN_LABELS[key])}
                  style={styles.swatchOption}>
                  <View
                    style={[
                      styles.swatch,
                      { backgroundColor: swatches[key].background, borderWidth: isChosen ? 2 : 1, borderColor: isChosen ? colors.ink : colors.lineStrong },
                    ]}>
                    {isChosen && <Check size={SWATCH_CHECK} color={swatches[key].text} strokeWidth={sizes.iconStroke} />}
                  </View>
                  <Text variant="caption" color={isChosen ? 'ink' : 'inkMuted'}>
                    {t(PAGE_LABELS[key])}
                  </Text>
                </Tap>
              );
            })}
          </Box>
        </Section>

        <Box row align="center" gap={3}>
          <Box flex>
            <Text>{t('book.redFilter')}</Text>
            <Text variant="caption" color="inkMuted">
              {t('book.redFilterDetail')}
            </Text>
          </Box>
          <Switch
            value={prefs.isRedFilterOn}
            onValueChange={(isRedFilterOn) => setReader({ isRedFilterOn })}
            accessibilityLabel={`${t('book.redFilter')}. ${t('book.redFilterDetail')}`}
          />
        </Box>

        {/* A sample line shows the result without closing the sheet. */}
        <View style={[styles.sample, { backgroundColor: page.background, borderColor: colors.line }]}>
          <PageText style={text}>
            {/* `t` is passed so the sample follows a language change: Trans does not listen for it itself. */}
            <Trans t={t} i18nKey="book.readerSample" components={{ spoken: <PageText style={{ color: page.text }} /> }} />
          </PageText>
          {/* The sheet is drawn above the page's own filter, so the sample carries one. */}
          <RedFilter />
        </View>
      </Box>

      {!!bookMenu && <OptionRows items={[{ icon: Ellipsis, title: t('book.bookOptions'), hasChevron: true, onPress: () => bookMenu.onOpen('options') }]} />}
    </SheetScrollView>
  );
};
