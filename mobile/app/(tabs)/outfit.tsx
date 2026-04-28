import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Menu } from 'lucide-react-native';
import Screen from '@/components/ui/Screen';
import TopBar from '@/components/ui/TopBar';
import Card from '@/components/ui/Card';
import Heading from '@/components/ui/Heading';
import Text from '@/components/ui/Text';
import Button from '@/components/ui/Button';
import Chip from '@/components/ui/Chip';
import PhotoUploadArea from '@/components/ui/PhotoUploadArea';
import { colors, featureAccent, radius, spacing } from '@/lib/theme';

const OCCASIONS = ['Wedding', 'Festival', 'Casual', 'Work', 'Party', 'Date', 'Other'] as const;
type Occasion = typeof OCCASIONS[number];

export default function OutfitScreen() {
  const [photoUri, setPhotoUri] = useState<string | undefined>();
  const [occasion, setOccasion] = useState<Occasion | null>(null);

  function handleAnalyze() {
    // POST /analysis/analyze with photo + occasion + clothingPreference from AsyncStorage
  }

  return (
    <Screen scroll padded={false}>
      <TopBar
        variant="wordmark"
        leftAction={{ icon: Menu, onPress: () => {} }}
        rightAction={
          <View style={s.avatar}>
            <Text variant="caption" color="textInverse">P</Text>
          </View>
        }
      />

      <View style={s.section}>
        <Heading level={1}>Let's style you</Heading>
        <View style={s.gap} />
        <Text variant="body" color="textSecondary">
          Share a photo to see looks made for you
        </Text>
      </View>

      <View style={s.section}>
        <PhotoUploadArea
          feature="outfit"
          onPhotoSelected={setPhotoUri}
          selectedUri={photoUri}
          helperText="We'll generate looks that match your style"
        />
      </View>

      <View style={s.section}>
        <Text variant="label" color="softUmber">Occasion</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={s.chipsRow}
        >
          {OCCASIONS.map((o) => (
            <Chip
              key={o}
              label={o}
              selected={occasion === o}
              onPress={() => setOccasion(prev => (prev === o ? null : o))}
              feature="outfit"
            />
          ))}
        </ScrollView>
      </View>

      <View style={s.section}>
        <Button
          label="Analyze my look"
          onPress={handleAnalyze}
          disabled={!photoUri}
        />
        <Text variant="caption" color="textMuted" align="center">
          3 free analyses remaining today
        </Text>
      </View>

      <View style={s.section}>
        <Text variant="label" color="softUmber">Trending</Text>
        <Card variant="default" padded={false} onPress={() => {}}>
          <View style={s.trendingRow}>
            <View style={s.trendingPlaceholder} />
            <View style={s.trendingText}>
              <Text variant="label" color="terracotta">trending</Text>
              <Heading level={3}>The linen edit for summer</Heading>
            </View>
          </View>
        </Card>
      </View>

      <View style={s.bottomPad} />
    </Screen>
  );
}

const s = StyleSheet.create({
  section: {
    paddingHorizontal: spacing.lg,
    marginTop: spacing.lg,
    gap: spacing.sm,
  },
  gap: {
    height: spacing.xs,
  },
  avatar: {
    width: spacing.xl,
    height: spacing.xl,
    borderRadius: radius.pill,
    backgroundColor: colors.deepUmber,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  trendingRow: {
    flexDirection: 'row',
    height: 100,
  },
  trendingPlaceholder: {
    width: 100,
    backgroundColor: colors.warmBeige,
  },
  trendingText: {
    flex: 1,
    padding: spacing.md,
    gap: spacing.xs,
  },
  bottomPad: {
    height: spacing.xl,
  },
});
