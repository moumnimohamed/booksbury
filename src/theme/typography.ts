import type { TextStyle } from 'react-native';

/** A text style with every measurement defined, so components can do math with it. */
export type TextToken = {
  fontFamily: string;
  fontWeight: NonNullable<TextStyle['fontWeight']>;
  fontSize: number;
  lineHeight: number;
  letterSpacing: number;
};

/**
 * Font families. The names match the keys registered with expo-font in the
 * root layout. Headings use a high-contrast serif and everything else a clean
 * sans, as in the Figma kit.
 */
export const fontFamilies = {
  heading: 'DMSerifDisplay_400Regular',
  body: 'DMSans_400Regular',
  bodyMedium: 'DMSans_500Medium',
  /** Reading fonts offered in the reader's text settings. */
  readingSerif: 'Literata_400Regular',
  readingLegible: 'AtkinsonHyperlegible_400Regular',
} as const;

export const fontWeights = {
  regular: '400',
  medium: '500',
} as const;

export const fontSizes = {
  display: 30,
  title: 24,
  heading: 20,
  subheading: 17,
  bodyLarge: 16,
  body: 15,
  caption: 13,
  micro: 11,
} as const;

const heading = (fontSize: number): TextToken => ({
  fontFamily: fontFamilies.heading,
  fontWeight: fontWeights.regular,
  fontSize,
  lineHeight: Math.round(fontSize * 1.3),
  letterSpacing: 0,
});

const body = (fontSize: number, lineHeight: number, medium = false): TextToken => ({
  fontFamily: medium ? fontFamilies.bodyMedium : fontFamilies.body,
  fontWeight: medium ? fontWeights.medium : fontWeights.regular,
  fontSize,
  lineHeight,
  letterSpacing: 0,
});

export const textVariants = {
  /** 30px serif, the greeting on Home. */
  display: heading(fontSizes.display),
  /** 24px serif, screen titles and the book title on the player. */
  title: heading(fontSizes.title),
  /** 20px serif, section titles such as a genre row. */
  heading: heading(fontSizes.heading),
  /** 17px serif, book titles under covers and in lists. */
  subheading: heading(fontSizes.subheading),
  /** 17px sans with a tall line, the reading text. */
  paragraph: body(fontSizes.subheading, 28),
  /** 16px sans, single-line labels. */
  bodyLarge: body(fontSizes.bodyLarge, 22),
  /** 15px sans, buttons, chips and authors. */
  body: body(fontSizes.body, 20),
  /** 15px medium sans, header titles and selected labels. */
  label: body(fontSizes.body, 20, true),
  /** 13px sans, secondary lines. */
  caption: body(fontSizes.caption, 18),
  /** 11px sans, the smallest metadata. */
  micro: body(fontSizes.micro, 14),
} as const satisfies Record<string, TextToken>;

export type TextVariant = keyof typeof textVariants;

export const typography = {
  families: fontFamilies,
  weights: fontWeights,
  sizes: fontSizes,
  variants: textVariants,
} as const;
