import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, Bell, Heart } from 'lucide-react-native';
import { colors, spacing } from '@/lib/theme';
import Screen from '@/components/ui/Screen';
import Heading from '@/components/ui/Heading';
import Text from '@/components/ui/Text';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Input from '@/components/ui/Input';
import Chip from '@/components/ui/Chip';
import TopBar from '@/components/ui/TopBar';
import TabBar, { TabName } from '@/components/ui/TabBar';
import PhotoUploadArea from '@/components/ui/PhotoUploadArea';

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={s.section}>
      <Text variant="label" color="mutedUmber">{title}</Text>
      <View style={s.sectionContent}>{children}</View>
    </View>
  );
}

function Divider() {
  return <View style={s.divider} />;
}

export default function DesignPreview() {
  const [inputVal, setInputVal] = useState('');
  const [multiVal, setMultiVal] = useState('');
  const [activeTab, setActiveTab] = useState<TabName>('outfit');
  const [selectedChips, setSelectedChips] = useState<Record<string, boolean>>({});
  const [photoUri, setPhotoUri] = useState<string | undefined>();

  function toggleChip(key: string) {
    setSelectedChips(prev => ({ ...prev, [key]: !prev[key] }));
  }

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>

        {/* ── TOPBAR ─────────────────────────────────────── */}
        <Section title="TopBar — wordmark">
          <TopBar variant="wordmark" />
        </Section>

        <Section title="TopBar — title with actions">
          <TopBar
            variant="title"
            title="Profile"
            leftAction={{ icon: ArrowLeft, onPress: () => {} }}
            rightAction={{ icon: Bell, onPress: () => {} }}
          />
        </Section>

        <Section title="TopBar — with scroll border">
          <TopBar variant="wordmark" showBorder rightAction={{ icon: Heart, onPress: () => {} }} />
        </Section>

        <Divider />

        {/* ── HEADING ────────────────────────────────────── */}
        <Section title="Heading">
          <Heading level={1}>Style you, beautifully</Heading>
          <Heading level={2}>Your outfit suggestions</Heading>
          <Heading level={3}>Henna design result</Heading>
          <Heading level={4}>Edit preferences</Heading>
          <Heading level={2} color="terracotta" align="center">Centered terracotta</Heading>
          <Heading level={3} color="amethyst">Amethyst heading</Heading>
        </Section>

        <Divider />

        {/* ── TEXT ───────────────────────────────────────── */}
        <Section title="Text">
          <Text variant="body">Body text — DM Sans regular at 16px. Warm and readable.</Text>
          <Text variant="bodyMedium">Body medium — slightly heavier for emphasis.</Text>
          <Text variant="bodySmall" color="textSecondary">Body small secondary — captions and metadata.</Text>
          <Text variant="bodySmallMedium">Body small medium — compact labels.</Text>
          <Text variant="label" color="softUmber">Label — spaced tracking for section headers</Text>
          <Text variant="caption" color="textMuted">Caption — smallest text. Use for timestamps, hints.</Text>
          <Text variant="body" color="terracotta">Terracotta body — feature emphasis.</Text>
          <Text variant="body" color="amethyst">Amethyst — henna feature text.</Text>
          <Text variant="body" color="peacock">Peacock — nails feature text.</Text>
        </Section>

        <Divider />

        {/* ── BUTTON ─────────────────────────────────────── */}
        <Section title="Button — primary">
          <Button label="Analyze my look" onPress={() => {}} />
          <Button label="Generate henna design" onPress={() => {}} feature="henna" />
          <Button label="Try nail designs" onPress={() => {}} feature="nails" />
          <Button label="Suggest a hairdo" onPress={() => {}} feature="hairdo" />
          <Button label="Save to collection" onPress={() => {}} feature="saved" />
        </Section>

        <Section title="Button — secondary">
          <Button label="View more" onPress={() => {}} variant="secondary" />
          <Button label="Customize design" onPress={() => {}} variant="secondary" feature="henna" />
        </Section>

        <Section title="Button — ghost">
          <Button label="Skip for now" onPress={() => {}} variant="ghost" />
          <Button label="View tutorial" onPress={() => {}} variant="ghost" feature="henna" />
        </Section>

        <Section title="Button — destructive">
          <Button label="Delete account" onPress={() => {}} variant="destructive" />
        </Section>

        <Section title="Button — sizes">
          <Button label="Large button" onPress={() => {}} size="large" />
          <Button label="Medium button" onPress={() => {}} size="medium" />
          <Button label="Small button" onPress={() => {}} size="small" fullWidth={false} />
        </Section>

        <Section title="Button — states">
          <Button label="Loading…" onPress={() => {}} loading />
          <Button label="Disabled" onPress={() => {}} disabled />
          <Button label="Not full width" onPress={() => {}} fullWidth={false} />
        </Section>

        <Section title="Button — with icons">
          <Button label="Upload photo" onPress={() => {}} iconLeft={ArrowLeft} />
          <Button label="Continue" onPress={() => {}} iconRight={Bell} />
        </Section>

        <Divider />

        {/* ── CARD ───────────────────────────────────────── */}
        <Section title="Card — default">
          <Card>
            <Heading level={3}>Silk saree occasion set</Heading>
            <Text variant="bodySmall" color="textSecondary">
              Curated for wedding + festival occasions
            </Text>
          </Card>
        </Section>

        <Section title="Card — elevated">
          <Card variant="elevated">
            <Heading level={4}>Elevated card</Heading>
            <Text variant="bodySmall" color="textSecondary">Stronger shadow, same radius.</Text>
          </Card>
        </Section>

        <Section title="Card — flat">
          <Card variant="flat">
            <Text variant="body">Flat — no shadow, just the cream surface.</Text>
          </Card>
        </Section>

        <Section title="Card — outlined">
          <Card variant="outlined">
            <Text variant="body">Outlined — transparent with soft border.</Text>
          </Card>
        </Section>

        <Section title="Card — feature tints">
          <Card feature="henna">
            <Heading level={4} color="amethyst">Henna tint</Heading>
            <Text variant="bodySmall">Amethyst soft at 15% opacity.</Text>
          </Card>
          <Card feature="nails">
            <Heading level={4} color="peacock">Nails tint</Heading>
            <Text variant="bodySmall">Peacock soft at 15% opacity.</Text>
          </Card>
          <Card feature="saved">
            <Heading level={4} color="marigold">Saved tint</Heading>
            <Text variant="bodySmall">Marigold soft at 15% opacity.</Text>
          </Card>
        </Section>

        <Section title="Card — tappable">
          <Card onPress={() => {}}>
            <Text variant="bodyMedium">Tap me — this card is pressable.</Text>
            <Text variant="bodySmall" color="textSecondary">Opacity 0.92 on press.</Text>
          </Card>
        </Section>

        <Divider />

        {/* ── INPUT ──────────────────────────────────────── */}
        <Section title="Input — default">
          <Input
            label="Display name"
            value={inputVal}
            onChangeText={setInputVal}
            placeholder="Your name"
          />
        </Section>

        <Section title="Input — with helper">
          <Input
            label="Email"
            value={inputVal}
            onChangeText={setInputVal}
            placeholder="you@email.com"
            helperText="We'll never share your email."
            keyboardType="email-address"
            autoCapitalize="none"
          />
        </Section>

        <Section title="Input — optional">
          <Input
            label="Describe your style"
            value={inputVal}
            onChangeText={setInputVal}
            placeholder="Describe your vision (optional)"
            optional
          />
        </Section>

        <Section title="Input — error state">
          <Input
            label="Password"
            value={inputVal}
            onChangeText={setInputVal}
            placeholder="Enter password"
            secureTextEntry
            error="Password must be at least 8 characters."
          />
        </Section>

        <Section title="Input — multiline">
          <Input
            label="Notes"
            value={multiVal}
            onChangeText={setMultiVal}
            placeholder="Any special requests…"
            multiline
            optional
          />
        </Section>

        <Divider />

        {/* ── CHIP ───────────────────────────────────────── */}
        <Section title="Chip — outfit (default accent)">
          <View style={s.chipRow}>
            {['Wedding', 'Festival', 'Casual', 'Work', 'Party'].map((c) => (
              <Chip
                key={c}
                label={c}
                selected={!!selectedChips[c]}
                onPress={() => toggleChip(c)}
              />
            ))}
          </View>
        </Section>

        <Section title="Chip — henna feature">
          <View style={s.chipRow}>
            {['Traditional', 'Arabic', 'Minimalist', 'Bridal'].map((c) => (
              <Chip
                key={c}
                label={c}
                selected={!!selectedChips[`henna-${c}`]}
                onPress={() => toggleChip(`henna-${c}`)}
                feature="henna"
              />
            ))}
          </View>
        </Section>

        <Section title="Chip — nails, small size">
          <View style={s.chipRow}>
            {['Minimalist', 'Glam', 'French', 'Floral', 'Geometric'].map((c) => (
              <Chip
                key={c}
                label={c}
                selected={!!selectedChips[`nail-${c}`]}
                onPress={() => toggleChip(`nail-${c}`)}
                feature="nails"
                size="small"
              />
            ))}
          </View>
        </Section>

        <Section title="Chip — saved feature">
          <View style={s.chipRow}>
            {['Favourites', 'Recent'].map((c) => (
              <Chip
                key={c}
                label={c}
                selected={!!selectedChips[`saved-${c}`]}
                onPress={() => toggleChip(`saved-${c}`)}
                feature="saved"
              />
            ))}
          </View>
        </Section>

        <Divider />

        {/* ── PHOTO UPLOAD AREA ──────────────────────────── */}
        <Section title="PhotoUploadArea — default (outfit)">
          <PhotoUploadArea
            onPhotoSelected={setPhotoUri}
            helperText="We'll generate looks that match your style"
          />
        </Section>

        <Section title="PhotoUploadArea — henna feature">
          <PhotoUploadArea
            onPhotoSelected={() => {}}
            feature="henna"
            helperText="Optional — helps us personalise placement"
          />
        </Section>

        <Section title="PhotoUploadArea — compact (nails)">
          <PhotoUploadArea
            onPhotoSelected={() => {}}
            feature="nails"
            helperText="Hand photo for realistic overlay"
            compact
          />
        </Section>

        <Section title="PhotoUploadArea — with selected photo">
          {photoUri ? (
            <PhotoUploadArea
              onPhotoSelected={setPhotoUri}
              selectedUri={photoUri}
            />
          ) : (
            <Text variant="bodySmall" color="textMuted">
              Select a photo above to see this state
            </Text>
          )}
        </Section>

        <Divider />

        {/* ── TABBAR ─────────────────────────────────────── */}
        <Section title="TabBar — all tabs (tap to switch active)">
          <View style={s.tabBarWrapper}>
            <TabBar activeTab={activeTab} onTabPress={setActiveTab} />
          </View>
        </Section>

        {/* ── COLOUR PALETTE ─────────────────────────────── */}
        <Divider />
        <Section title="Colour tokens">
          <View style={s.paletteGrid}>
            {Object.entries(colors).map(([key, value]) => (
              <View key={key} style={s.swatch}>
                <View style={[s.swatchColor, { backgroundColor: value }]} />
                <Text variant="caption" color="textMuted" numberOfLines={1}>{key}</Text>
              </View>
            ))}
          </View>
        </Section>

        <View style={{ height: spacing.xxxl }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scroll: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
  },
  section: {
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  sectionContent: {
    gap: spacing.sm,
  },
  divider: {
    height: 1,
    backgroundColor: colors.borderSoft,
    marginVertical: spacing.md,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  tabBarWrapper: {
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  paletteGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  swatch: {
    width: 72,
    gap: 4,
  },
  swatchColor: {
    height: 40,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
});
