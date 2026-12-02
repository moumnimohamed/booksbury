import { ChevronRight, Ellipsis, List, Search } from 'lucide-react-native';
import type { ReactNode } from 'react';

import { Box } from '@/components/ui/box';
import { Button, ButtonText } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Divider } from '@/components/ui/divider';
import { Heading } from '@/components/ui/heading';
import { HStack } from '@/components/ui/hstack';
import { Icon } from '@/components/ui/icon';
import { Pressable } from '@/components/ui/pressable';
import { ScrollView } from '@/components/ui/scroll-view';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { fontFamilies, readerColors } from '@/constants/readerColors';
import { useReaderStyle } from '@/hooks/useReaderStyle';
import { useThemeColor } from '@/hooks/useThemeColor';
import { READER_FONT_SIZES, READER_PAGES, useSettingsStore, type ReaderPrefs } from '@/store/settingsStore';
import type { Audiobook } from '@/types/audiobook';

import type { BookSheetKind } from './BookSheets';

const FONTS: { key: ReaderPrefs['font']; label: string; family: string }[] = [
  { key: 'sans', label: 'Sans', family: fontFamilies.body },
  { key: 'serif', label: 'Serif', family: fontFamilies.reading },
  { key: 'legible', label: 'Legible', family: fontFamilies.legible },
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
  return (
    <VStack className="gap-2">
      <Text size="sm" className="text-muted-foreground">
        {title}
      </Text>
      {children}
    </VStack>
  );
}

/** Two or three choices as gluestack buttons, the chosen one solid. */
function choices<T extends string>(options: readonly { key: T; label: string }[], selected: T, onSelect: (key: T) => void) {
  return (
    <HStack className="gap-1 rounded-full bg-secondary p-1">
      {options.map((option) => (
        <Button
          key={option.key}
          size="sm"
          variant={option.key === selected ? 'default' : 'ghost'}
          className="h-9 flex-1 rounded-full"
          onPress={() => onSelect(option.key)}>
          <ButtonText className={option.key === selected ? '' : 'text-foreground'}>{option.label}</ButtonText>
        </Button>
      ))}
    </HStack>
  );
}

type ReaderMenuSheetProps = {
  book: Audiobook;
  /** Swaps the sheet content to the search, the chapter list or the book options. */
  onOpen: (kind: BookSheetKind) => void;
};

/**
 * The reader's "…" menu: search in text, the chapter list, the text settings
 * (like the "Aa" panel of e-book apps) and the book options. Text changes
 * apply live to the page behind the sheet.
 */
export function ReaderMenuSheet({ book, onOpen }: ReaderMenuSheetProps) {
  const prefs = useSettingsStore((state) => state.reader);
  const setReader = useSettingsStore((state) => state.setReader);
  const resetReader = useSettingsStore((state) => state.resetReader);
  const { page, text } = useReaderStyle();
  const appBackground = useThemeColor('background');

  const sizeIndex = READER_FONT_SIZES.indexOf(prefs.fontSize);
  const step = (delta: number): void => {
    const next = READER_FONT_SIZES[Math.min(Math.max(sizeIndex + delta, 0), READER_FONT_SIZES.length - 1)];
    setReader({ fontSize: next });
  };
  const family = FONTS.find((font) => font.key === prefs.font)?.family;
  // "Auto" shows the app background: the page follows the app theme.
  const pageColors = { auto: appBackground, white: readerColors.white, beige: readerColors.beige, dark: readerColors.dark } as const;

  const navRow = (icon: typeof Search, title: string, onPress: () => void, value?: string) => (
    <Pressable onPress={onPress} className="min-h-14 flex-row items-center gap-3 px-4 data-[active=true]:opacity-60">
      <Icon as={icon} size="lg" />
      <Text className="flex-1">{title}</Text>
      {value ? (
        <Text size="sm" className="text-muted-foreground">
          {value}
        </Text>
      ) : null}
      <Icon as={ChevronRight} size="lg" className="text-muted-foreground" />
    </Pressable>
  );

  return (
    <ScrollView className="grow-0" contentContainerClassName="gap-6 px-4 pb-6 pt-3">
      <Card className="rounded-2xl bg-secondary p-0">
        {navRow(Search, 'Search in text', () => onOpen('search'))}
        <Divider className="ml-12 bg-border" />
        {navRow(List, 'Chapters', () => onOpen('chapters'), String(book.chapters.length))}
      </Card>

      <VStack className="gap-4">
        <HStack className="items-center justify-between">
          <Heading size="xl" className="font-heading font-normal">
            Text
          </Heading>
          <Button variant="link" size="sm" onPress={resetReader}>
            <ButtonText className="text-brand">Reset</ButtonText>
          </Button>
        </HStack>

        <Section title="Typeface">
          <HStack className="gap-2">
            {FONTS.map((font) => {
              const selected = prefs.font === font.key;
              return (
                <Pressable
                  key={font.key}
                  onPress={() => setReader({ font: font.key })}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  accessibilityLabel={font.label}
                  className={`flex-1 items-center gap-0.5 rounded-xl py-3 ${selected ? 'bg-primary' : 'bg-secondary'}`}>
                  <Text className={selected ? 'text-primary-foreground' : ''} style={{ fontFamily: font.family, fontSize: 24, lineHeight: 32 }}>
                    Aa
                  </Text>
                  <Text size="xs" className={selected ? 'text-primary-foreground' : 'text-muted-foreground'}>
                    {font.label}
                  </Text>
                </Pressable>
              );
            })}
          </HStack>
        </Section>

        <Section title={`Size · ${prefs.fontSize}`}>
          <HStack className="gap-2">
            <Button variant="secondary" className="h-12 flex-1 rounded-full" isDisabled={sizeIndex <= 0} onPress={() => step(-1)} accessibilityLabel="Smaller text">
              <ButtonText style={{ fontFamily: family, fontSize: 14 }}>A</ButtonText>
            </Button>
            <Button
              variant="secondary"
              className="h-12 flex-1 rounded-full"
              isDisabled={sizeIndex >= READER_FONT_SIZES.length - 1}
              onPress={() => step(1)}
              accessibilityLabel="Larger text">
              <ButtonText style={{ fontFamily: family, fontSize: 22 }}>A</ButtonText>
            </Button>
          </HStack>
        </Section>

        <Section title="Line spacing">{choices(SPACINGS, prefs.spacing, (spacing) => setReader({ spacing }))}</Section>
        <Section title="Margins">{choices(MARGINS, prefs.margins, (margins) => setReader({ margins }))}</Section>
        <Section title="Alignment">{choices(ALIGNS, prefs.align, (align) => setReader({ align }))}</Section>

        <Section title="Page">
          <HStack className="gap-4">
            {READER_PAGES.map((key) => {
              const selected = prefs.page === key;
              return (
                <Pressable
                  key={key}
                  onPress={() => setReader({ page: key })}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  accessibilityLabel={`${PAGE_LABELS[key]} page`}
                  className="items-center gap-1">
                  <Box
                    className={`h-12 w-12 rounded-full ${selected ? 'border-[3px] border-brand' : 'border border-border'}`}
                    style={{ backgroundColor: pageColors[key] }}
                  />
                  <Text size="xs" className={selected ? '' : 'text-muted-foreground'}>
                    {PAGE_LABELS[key]}
                  </Text>
                </Pressable>
              );
            })}
          </HStack>
        </Section>

        {/* A sample line shows the result without closing the sheet. */}
        <Box className="rounded-xl p-4" style={{ backgroundColor: page.background }}>
          <Text style={text}>
            Call me Ishmael.{' '}
            <Text style={{ fontFamily: text.fontFamily, fontSize: text.fontSize, backgroundColor: page.highlightBackground, color: page.highlightText }}>
              Some years ago, never mind how long precisely,
            </Text>{' '}
            I thought I would sail about a little.
          </Text>
        </Box>
      </VStack>

      <Card className="rounded-2xl bg-secondary p-0">{navRow(Ellipsis, 'Book options', () => onOpen('options'))}</Card>
    </ScrollView>
  );
}
