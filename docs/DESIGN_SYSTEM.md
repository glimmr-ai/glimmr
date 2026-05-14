# Glimmr Design System

## Philosophy

Warm editorial, not tech utility. Every design decision should evoke a luxury fashion magazine or wedding invitation — never a SaaS dashboard. The aesthetic should feel quiet, considered, and culturally grounded. When in doubt, choose the more restrained option.

The product serves South Asian users. The design system must accommodate cultural specificity without falling into stereotypes — terracotta and warm cream feel like wedding palettes without literally being marigold and red. Restraint is what makes it feel premium.

## Core Principles

**Typography carries the brand.** Playfair Display headings paired with DM Sans body text is the foundation. Heading typography should always feel like editorial design, never tech UI.

**Whitespace is luxury.** Generous padding signals premium. Cramped layouts signal cheap.

**Cards over containers.** Soft rounded cards with subtle shadows create a tactile, magazine-like feel.

**No all-caps anywhere.** Sentence case for buttons, labels, and headings. The only exception is small-caps style labels using letter-spacing, never true uppercase.

**Cultural feature accents.** Each AI feature has its own jewel-tone accent: amethyst for henna, peacock for nails, terracotta for outfits (the default), marigold for saved/favorited content.

---

## Theme Tokens

This is the authoritative source for all design values. Implement as `frontend/lib/theme.ts` (or `mobile/lib/theme.ts` depending on your folder name).

```typescript
// lib/theme.ts

export const colors = {
  // Base palette
  terracotta:    '#C8956C',  // primary brand accent
  warmIvory:     '#F5E6DA',  // primary background
  deepUmber:     '#2D1B0E',  // primary text
  softUmber:     '#5A4A3E',  // secondary text
  mutedUmber:    '#8A7564',  // tertiary text, hints
  roseSand:      '#E8B89A',  // borders, dividers, soft accents
  creamWhite:    '#FAF1E8',  // card backgrounds (slightly lighter than ivory)
  warmBeige:     '#EFE2D2',  // alternate surface

  // Feature accents
  amethyst:      '#7B4FA6',  // henna feature
  amethystSoft:  '#E8DEF5',  // henna feature, soft background
  peacock:       '#1A6B5C',  // nails, shopping links
  peacockSoft:   '#D4E5DF',  // nails, soft background
  marigold:      '#D4A017',  // saved, favorited
  marigoldSoft:  '#F5EAC9',  // saved, soft background

  // Semantic
  background:    '#F5E6DA',
  surface:       '#FAF1E8',
  surfaceAlt:    '#EFE2D2',
  border:        '#E8B89A',
  borderSoft:    '#EFE2D2',
  textPrimary:   '#2D1B0E',
  textSecondary: '#5A4A3E',
  textMuted:     '#8A7564',
  textInverse:   '#FAF1E8',  // text on dark/colored backgrounds

  // States
  success:       '#1A6B5C',  // reuses peacock
  warning:       '#D4A017',  // reuses marigold
  dangerMuted:   '#B85450',  // soft red, not alarming
  dangerSoft:    '#F5DAD8',  // very soft pink for danger backgrounds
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
  xs:    4,
  sm:    8,
  md:    16,
  lg:    24,
  xl:    32,
  xxl:   40,
  xxxl:  64,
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

// Feature accent helper — returns the right colour pair for a feature
export const featureAccent = {
  outfit: { primary: colors.terracotta, soft: colors.roseSand },
  henna:  { primary: colors.amethyst,   soft: colors.amethystSoft },
  nails:  { primary: colors.peacock,    soft: colors.peacockSoft },
  hairdo: { primary: colors.terracotta, soft: colors.roseSand }, // shares outfit accent
  saved:  { primary: colors.marigold,   soft: colors.marigoldSoft },
} as const;

export type FeatureType = keyof typeof featureAccent;

// Single export for convenience
export const theme = {
  colors,
  typography,
  spacing,
  radius,
  shadows,
  featureAccent,
};

export default theme;
```

---

## Primitive Components

These ten components form the foundation of every screen. All other UI composes from these. Implement each in `components/ui/`.

### 1. Screen

The wrapper for every screen. Handles safe area insets, sets the background colour, manages keyboard avoidance.

**File:** `components/ui/Screen.tsx`

**Props:**
- `children: ReactNode`
- `background?: 'ivory' | 'cream' | 'umber'` — default `ivory`
- `scroll?: boolean` — wrap in ScrollView, default `false`
- `padded?: boolean` — apply default horizontal padding, default `true`

**Behaviour:**
- Uses `SafeAreaView` from `react-native-safe-area-context`
- Default background is `colors.background` (warm ivory)
- When `padded`, applies `paddingHorizontal: spacing.lg` (24px)
- When `scroll`, wraps in ScrollView with `keyboardShouldPersistTaps="handled"`

### 2. TopBar

The minimal top bar. Used on every main screen.

**File:** `components/ui/TopBar.tsx`

**Props:**
- `variant?: 'wordmark' | 'title'` — default `wordmark`
- `title?: string` — used when variant is `title`
- `leftAction?: { icon: IconName; onPress: () => void }` — back button or menu
- `rightAction?: { icon: IconName; onPress: () => void } | ReactNode`

**Behaviour:**
- Height 56px
- When variant is `wordmark`, shows "Glimmr" centered in `typography.h4` Playfair Display
- When variant is `title`, shows the title in `typography.bodyMedium` DM Sans (used for nested screens like "Profile")
- Background matches screen background (transparent)
- Bottom border `1px solid colors.borderSoft` only when scroll position has moved

### 3. TabBar

Bottom tab navigation, 5 tabs.

**File:** `components/ui/TabBar.tsx`

**Tabs (in order):** Outfit, Henna, Nails, Hairdo, History

**Behaviour:**
- Height 80px including safe area inset
- Background `colors.surface` (cream white)
- Top border `1px solid colors.borderSoft`
- Each tab:
  - Icon outline only (24px)
  - Active state: filled icon + label below in `typography.caption`, colored using that feature's `featureAccent.primary`
  - Inactive: icon only, `colors.mutedUmber`
- Use Lucide icons throughout: `shirt`, `flower`, `palette`, `scissors`, `clock`

### 4. Heading

Typed heading component using Playfair Display.

**File:** `components/ui/Heading.tsx`

**Props:**
- `level: 1 | 2 | 3 | 4` — required
- `children: ReactNode`
- `color?: keyof typeof colors` — default `deepUmber`
- `align?: 'left' | 'center' | 'right'` — default `left`

**Behaviour:**
- Maps level to `typography.h1` through `typography.h4`
- Uses `colors[color]`

### 5. Text

Typed body text component using DM Sans.

**File:** `components/ui/Text.tsx`

**Props:**
- `variant?: 'body' | 'bodyMedium' | 'bodySmall' | 'bodySmallMedium' | 'label' | 'caption'` — default `body`
- `children: ReactNode`
- `color?: keyof typeof colors` — default `textPrimary`
- `align?: 'left' | 'center' | 'right'` — default `left`
- `numberOfLines?: number`

**Behaviour:**
- Applies the corresponding typography style from the theme
- Inherits colour from `colors[color]`

### 6. Button

Primary actionable component.

**File:** `components/ui/Button.tsx`

**Props:**
- `label: string` — required, sentence case enforced
- `onPress: () => void` — required
- `variant?: 'primary' | 'secondary' | 'ghost' | 'destructive'` — default `primary`
- `feature?: FeatureType` — overrides primary colour with feature accent
- `size?: 'large' | 'medium' | 'small'` — default `large`
- `loading?: boolean`
- `disabled?: boolean`
- `iconLeft?: IconName`
- `iconRight?: IconName`
- `fullWidth?: boolean` — default `true`

**Behaviour:**

Primary variant:
- Background `colors.terracotta` (or `featureAccent[feature].primary` when feature set)
- Text `colors.textInverse` in `typography.button`
- Border radius `radius.lg` (16px)
- Padding `spacing.md` vertical, `spacing.lg` horizontal
- On press: opacity 0.8

Secondary variant:
- Background transparent
- Border `1.5px solid colors.terracotta` (or feature primary)
- Text `colors.terracotta` (or feature primary)
- Same padding and radius

Ghost variant:
- No background, no border
- Text `colors.terracotta` (or feature primary) in `typography.bodyMedium`
- Padding `spacing.sm` vertical, `spacing.md` horizontal

Destructive variant:
- Background transparent
- Text `colors.dangerMuted` in `typography.bodyMedium`
- Used only for delete account

Loading state:
- Replace label with ActivityIndicator in inverse colour
- Disable interaction

**Critical rule:** Label is always sentence case. The component should warn (in dev) if it detects all-caps input.

### 7. Card

Container for content sections.

**File:** `components/ui/Card.tsx`

**Props:**
- `children: ReactNode`
- `variant?: 'default' | 'elevated' | 'flat' | 'outlined'` — default `default`
- `feature?: FeatureType` — adds soft feature-coloured tint
- `padded?: boolean` — default `true`
- `onPress?: () => void` — makes the card tappable

**Behaviour:**

Default variant:
- Background `colors.surface` (cream white)
- Border radius `radius.xl` (20px)
- Shadow `shadows.card`
- Padding `spacing.md` (16px) when `padded`

Elevated variant:
- Same but `shadows.elevated`

Flat variant:
- No shadow
- Background `colors.surface`

Outlined variant:
- Background transparent
- Border `1px solid colors.borderSoft`
- No shadow

When `feature` is set, the background tints toward that feature's soft colour at 15% opacity.

When `onPress` is provided, the entire card is a Pressable with opacity 0.92 on press.

### 8. Input

Text input field.

**File:** `components/ui/Input.tsx`

**Props:**
- `value: string`
- `onChangeText: (text: string) => void`
- `placeholder?: string`
- `label?: string`
- `helperText?: string`
- `error?: string`
- `multiline?: boolean`
- `secureTextEntry?: boolean`
- `keyboardType?: 'default' | 'email-address' | 'numeric'`
- `autoCapitalize?: 'none' | 'sentences' | 'words'`
- `optional?: boolean` — appends "(optional)" to label

**Behaviour:**
- Label above input in `typography.label`, `colors.softUmber`
- "(optional)" suffix in `colors.mutedUmber` lowercase, after a space
- Input field:
  - Background `colors.surface` (cream white)
  - Border `1px solid colors.borderSoft`
  - On focus: border `colors.terracotta`
  - Border radius `radius.md` (12px)
  - Padding `spacing.md` (16px)
  - Text `typography.body`, `colors.textPrimary`
  - Placeholder `colors.mutedUmber`
- Error state:
  - Border `colors.dangerMuted`
  - Error text below in `typography.caption`, `colors.dangerMuted`
- Helper text below in `typography.caption`, `colors.textMuted`
- For multiline: `minHeight: 100`, top-aligned text

### 9. Chip

Tappable pill for selectable options.

**File:** `components/ui/Chip.tsx`

**Props:**
- `label: string`
- `selected: boolean`
- `onPress: () => void`
- `feature?: FeatureType` — colour theme
- `size?: 'medium' | 'small'` — default `medium`

**Behaviour:**

Unselected state:
- Background `colors.surface`
- Border `1px solid` of feature primary (defaults to terracotta)
- Text feature primary in `typography.bodySmall`
- Padding: `spacing.sm` vertical, `spacing.md` horizontal
- Border radius `radius.pill`

Selected state:
- Background feature primary
- Border same colour
- Text `colors.textInverse`
- Same padding and radius

Small size:
- Reduced padding `spacing.xs` vertical, `spacing.sm` horizontal
- `typography.caption`

**Usage:** Always sentence case labels.

### 10. PhotoUploadArea

The dashed-border card for photo uploads.

**File:** `components/ui/PhotoUploadArea.tsx`

**Props:**
- `onPhotoSelected: (uri: string) => void`
- `feature?: FeatureType` — colour theme
- `helperText?: string` — small text below the icon
- `compact?: boolean` — smaller version for henna/nails optional uploads
- `selectedUri?: string` — when set, shows the photo with replace overlay

**Behaviour:**
- Background `colors.surface`
- Border: `2px dashed` of feature primary at 60% opacity (defaults to roseSand)
- Border radius `radius.xl` (24px)
- Centered content:
  - Camera icon outline (32px in default, 20px in compact) in feature primary
  - Primary label "Tap to add a photo" in `typography.bodyMedium`, `colors.textPrimary`
  - Helper text in `typography.bodySmall`, `colors.textMuted`
- Default size: `minHeight: 200px`
- Compact size: `minHeight: 80px`, horizontal layout (icon left, text right)
- On press: opens action sheet with "Take a photo" / "Choose from library"
- Uses `expo-image-picker`
- Always passes `mediaTypes: 'Images'` and `quality: 0.85`
- After selection, runs `expo-image-manipulator` with `{ resize: { width: 1024 }, rotate: true }` to fix EXIF
- When `selectedUri` is provided, shows the photo filling the card with a small "Change" overlay button

---

## Composition Examples

These show how the primitives combine. Implement these as part of the design preview screen.

**Empty-state photo uploader (Outfit Home):**

```tsx
<Screen>
  <TopBar variant="wordmark" rightAction={<Avatar />} />
  <Heading level={1}>Let's style you</Heading>
  <Text variant="body" color="textSecondary">
    Share a photo to see looks made for you
  </Text>
  <Spacer size="lg" />
  <PhotoUploadArea
    onPhotoSelected={handlePhoto}
    helperText="We'll generate looks that match your style"
  />
  <Spacer size="xl" />
  <Text variant="label" color="softUmber">Occasion</Text>
  <ChipRow>
    <Chip label="Wedding" selected={occasion === 'wedding'} onPress={...} />
    <Chip label="Festival" selected={occasion === 'festival'} onPress={...} />
    {/* etc */}
  </ChipRow>
  <Spacer size="xxl" />
  <Button label="Analyze my look" onPress={handleAnalyze} />
</Screen>
```

**Henna design result card:**

```tsx
<Card variant="default" padded={false}>
  <Image source={{ uri: design.imageUrl }} style={{ aspectRatio: 1 }} />
  <View style={{ padding: spacing.md }}>
    <Heading level={3}>{design.name}</Heading>
    <Spacer size="xs" />
    <Text variant="bodySmall" color="textSecondary">
      {design.description}
    </Text>
    <Spacer size="md" />
    <ChipRow>
      {design.motifs.map(m =>
        <Chip key={m} label={m} selected={false} feature="henna" size="small" />
      )}
    </ChipRow>
    <Divider />
    <Row>
      <Button variant="ghost" feature="henna" label="Customize" onPress={...} />
      <Button variant="ghost" feature="henna" label="View tutorial" onPress={...} />
    </Row>
  </View>
</Card>
```

---

## Implementation Order

When you build, follow this exact order. It prevents dependency tangles.

1. `lib/theme.ts` — all tokens
2. `components/ui/Screen.tsx` — wrapper
3. `components/ui/Heading.tsx` and `Text.tsx` — typography primitives
4. `components/ui/Button.tsx` — most-used component
5. `components/ui/Card.tsx` — second most-used
6. `components/ui/Input.tsx`
7. `components/ui/Chip.tsx`
8. `components/ui/TopBar.tsx` and `TabBar.tsx` — navigation
9. `components/ui/PhotoUploadArea.tsx` — most complex
10. `app/_design-preview.tsx` — visual verification screen showing every component variant

After step 10, do a visual walkthrough on a real device. Every variant should look correct. Adjust the theme tokens once everything is rendered — easier to fine-tune values when you can see them in context.

Only after this is complete, start building feature screens.

---

## Rules of Engagement

When implementing screens, every file must:

1. **Import only from theme tokens.** Never hardcode colours, font sizes, padding, or radii. If you find yourself typing `'#C8956C'` or `padding: 16`, stop and import from theme.

2. **Compose from primitives.** Don't build a custom button on a feature screen. Use `<Button />`. Don't style a one-off card. Use `<Card />`. If a primitive doesn't fit a need, fix the primitive — don't bypass it.

3. **No inline styles for visual properties.** Layout-only inline styles (flex, position, dimensions for unique layouts) are fine. Visual properties (colours, fonts, padding presets) come from the theme.

4. **Sentence case everywhere.** "Analyze my look" not "ANALYZE MY LOOK". "Continue" not "CONTINUE". Buttons, labels, headings — all sentence case.

5. **Spacing uses theme values only.** `spacing.lg` not `24`. This makes global tweaks possible.

6. **Feature accents through the helper.** `featureAccent.henna.primary` not `colors.amethyst`. This way, if you ever rethink the henna colour, one change updates everywhere.

If you see code drifting from these rules during a Claude Code session, stop and refactor before adding more screens.