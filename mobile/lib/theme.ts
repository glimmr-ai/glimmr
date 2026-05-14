// lib/theme.ts

export const colors = {
  // Base palette
  terracotta:    '#C8956C',
  warmIvory:     '#F5E6DA',
  deepUmber:     '#2D1B0E',
  softUmber:     '#5A4A3E',
  mutedUmber:    '#8A7564',
  roseSand:      '#E8B89A',
  creamWhite:    '#FAF1E8',
  warmBeige:     '#EFE2D2',

  // Feature accents
  amethyst:      '#7B4FA6',
  amethystSoft:  '#E8DEF5',
  peacock:       '#1A6B5C',
  peacockSoft:   '#D4E5DF',
  marigold:      '#D4A017',
  marigoldSoft:  '#F5EAC9',

  // Semantic
  background:    '#F5E6DA',
  surface:       '#FAF1E8',
  surfaceAlt:    '#EFE2D2',
  border:        '#E8B89A',
  borderSoft:    '#EFE2D2',
  textPrimary:   '#2D1B0E',
  textSecondary: '#5A4A3E',
  textMuted:     '#8A7564',
  textInverse:   '#FAF1E8',

  // States
  success:       '#1A6B5C',
  warning:       '#D4A017',
  dangerMuted:   '#B85450',
  dangerSoft:    '#F5DAD8',
} as const;

export const typography = {
  // Headings — Playfair Display
  h1: {
    fontFamily: 'PlayfairDisplay_500Medium',
    fontSize: 32,
    lineHeight: 40,
    letterSpacing: -0.5,
  },
  h2: {
    fontFamily: 'PlayfairDisplay_500Medium',
    fontSize: 24,
    lineHeight: 32,
    letterSpacing: -0.3,
  },
  h3: {
    fontFamily: 'PlayfairDisplay_500Medium',
    fontSize: 20,
    lineHeight: 28,
  },
  h4: {
    fontFamily: 'PlayfairDisplay_500Medium',
    fontSize: 18,
    lineHeight: 24,
  },

  // Body — DM Sans
  body: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    lineHeight: 24,
  },
  bodyMedium: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 16,
    lineHeight: 24,
  },
  bodySmall: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    lineHeight: 20,
  },
  bodySmallMedium: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 14,
    lineHeight: 20,
  },

  // Specialized
  label: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 0.8,
  },
  caption: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    lineHeight: 16,
  },
  button: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 16,
    lineHeight: 24,
  },
  buttonSmall: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 14,
    lineHeight: 20,
  },
} as const;

export const spacing = {
  xs:   4,
  sm:   8,
  md:   16,
  lg:   24,
  xl:   32,
  xxl:  40,
  xxxl: 64,
} as const;

export const radius = {
  none: 0,
  sm:   8,
  md:   12,
  lg:   16,
  xl:   20,
  xxl:  24,
  pill: 999,
} as const;

export const shadows = {
  none: {},
  sm: {
    shadowColor: '#2D1B0E',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  card: {
    shadowColor: '#2D1B0E',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  elevated: {
    shadowColor: '#2D1B0E',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
} as const;

export const featureAccent = {
  outfit: { primary: colors.terracotta, soft: colors.roseSand },
  henna:  { primary: colors.amethyst,   soft: colors.amethystSoft },
  nails:  { primary: colors.peacock,    soft: colors.peacockSoft },
  hairdo: { primary: colors.terracotta, soft: colors.roseSand },
  saved:  { primary: colors.marigold,   soft: colors.marigoldSoft },
} as const;

export type FeatureType = keyof typeof featureAccent;

export const theme = {
  colors,
  typography,
  spacing,
  radius,
  shadows,
  featureAccent,
};

export default theme;
