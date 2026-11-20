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
 * root layout.
 *
 * The style guide names "Kantumruy" for body text, but that font only has
 * Khmer glyphs. Figma therefore draws every Latin character of the screens
 * with Noto Sans, which is the font used here to match them.
 */
export const fontFamilies = {
  heading: 'DMSerifDisplay_400Regular',
  body: 'NotoSans_400Regular',
} as const;

export const fontWeights = {
  regular: '400',
} as const;

export const fontSizes = {
  display: 28,
  title: 22,
  heading: 18,
  subheading: 16,
  bodyLarge: 16,
  body: 14,
  caption: 12,
  micro: 10,
} as const;

/** Figma applies -2% tracking to every body style. */
const bodyTracking = (size: number): number => -0.02 * size;

const heading = (fontSize: number): TextToken => ({
  fontFamily: fontFamilies.heading,
  fontWeight: fontWeights.regular,
  fontSize,
  // DM Serif Display "auto" line height in Figma is about 1.37 times the size.
  lineHeight: Math.round(fontSize * 1.37),
  letterSpacing: 0,
});

const body = (fontSize: number, lineHeight: number): TextToken => ({
  fontFamily: fontFamilies.body,
  fontWeight: fontWeights.regular,
  fontSize,
  lineHeight,
  letterSpacing: bodyTracking(fontSize),
});

export const textVariants = {
  /** 28px serif, used for the large figure on the book screen. */
  display: heading(fontSizes.display),
  /** 22px serif, used for screen titles and section titles. */
  title: heading(fontSizes.title),
  /** 18px serif, used for card titles. */
  heading: heading(fontSizes.heading),
  /** 16px serif, used for list item titles. */
  subheading: heading(fontSizes.subheading),
  /** 16px sans, long-form reading text. */
  paragraph: body(fontSizes.bodyLarge, 22),
  /** 16px sans, single-line labels. */
  bodyLarge: body(fontSizes.bodyLarge, 21),
  /** 14px sans, buttons, chips and metadata. */
  body: { ...body(fontSizes.body, 21), letterSpacing: 0 },
  /** 14px sans with tracking, used inside chips. */
  label: body(fontSizes.body, 21),
  /** 12px sans, secondary lines. */
  caption: body(fontSizes.caption, 18),
  /** 10px sans, smallest metadata. */
  micro: body(fontSizes.micro, 15),
} as const satisfies Record<string, TextToken>;

export type TextVariant = keyof typeof textVariants;

export const typography = {
  families: fontFamilies,
  weights: fontWeights,
  sizes: fontSizes,
  variants: textVariants,
} as const;
