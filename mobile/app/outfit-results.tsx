import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Linking, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ChevronLeft, LogIn, ShoppingBag } from 'lucide-react-native';
import Screen from '@/components/ui/Screen';
import TopBar from '@/components/ui/TopBar';
import Card from '@/components/ui/Card';
import Heading from '@/components/ui/Heading';
import Text from '@/components/ui/Text';
import Button from '@/components/ui/Button';
import Chip from '@/components/ui/Chip';
import { generateRecommendations, OutfitRecommendation, StyleAnalysis } from '@/lib/api';
import { colors, featureAccent, radius, spacing } from '@/lib/theme';

interface PendingResult {
  analysis: StyleAnalysis;
  sessionId?: string;
  guestResultId?: string;
  occasion?: string;
  guest: boolean;
}

export default function OutfitResultsScreen() {
  const [result, setResult] = useState<PendingResult | null>(null);
  const [outfits, setOutfits] = useState<OutfitRecommendation[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    AsyncStorage.getItem('glimmr_pending_result').then(raw => {
      if (!raw) return;
      const parsed: PendingResult = JSON.parse(raw);
      setResult(parsed);
      AsyncStorage.removeItem('glimmr_pending_result');

      if (!parsed.guest && parsed.sessionId) {
        fetchRecommendations(parsed.sessionId);
      }
    });
  }, []);

  async function fetchRecommendations(sessionId: string) {
    setLoading(true);
    setError('');
    try {
      const res = await generateRecommendations(sessionId);
      setOutfits(res.data.session.recommendations?.outfits ?? []);
    } catch {
      setError('Could not load recommendations. Tap to retry.');
    } finally {
      setLoading(false);
    }
  }

  const accent = featureAccent.outfit.primary;

  if (!result) {
    return (
      <Screen padded>
        <TopBar variant="wordmark" leftAction={{ icon: ChevronLeft, onPress: () => router.back() }} />
        <View style={s.center}>
          <ActivityIndicator color={accent} />
        </View>
      </Screen>
    );
  }

  const profile = (result.analysis.styleProfile ?? result.analysis.overallStyle ?? 'Your style') as string;
  const count = outfits.length;

  return (
    <Screen
      scroll
      padded={false}
      footer={
        result.guest ? (
          <View style={s.footer}>
            <View style={s.guestBanner}>
              <LogIn size={16} color={accent} />
              <Text variant="bodyMedium" style={s.guestBannerText}>
                Sign in to get personalised outfit picks
              </Text>
              <Button label="Sign in" variant="ghost" onPress={() => router.push('/sign-in')} />
            </View>
          </View>
        ) : undefined
      }
    >
      <TopBar
        variant="wordmark"
        leftAction={{ icon: ChevronLeft, onPress: () => router.back() }}
      />

      {/* Header */}
      <View style={s.header}>
        <Text variant="label" color="terracotta">
          {result.occasion ? result.occasion.toLowerCase() : 'outfit'} · {profile}
        </Text>
        <Heading level={1}>
          {loading
            ? 'Finding your looks…'
            : count > 0
            ? `${count} look${count === 1 ? '' : 's'} for you`
            : result.guest
            ? 'Your style, decoded'
            : 'Your looks'}
        </Heading>
      </View>

      {/* Loading */}
      {loading && (
        <View style={s.loadingBox}>
          <ActivityIndicator size="large" color={accent} />
          <Text variant="body" color="textSecondary" align="center">
            Our AI is curating outfits just for you…
          </Text>
          <Text variant="caption" color="textMuted" align="center">
            This takes 20–40 seconds
          </Text>
        </View>
      )}

      {/* Error / retry */}
      {!loading && error ? (
        <View style={s.section}>
          <Text variant="body" color="textSecondary" align="center">{error}</Text>
          {result.sessionId && (
            <Button label="Retry" variant="secondary"
              onPress={() => fetchRecommendations(result.sessionId!)} />
          )}
        </View>
      ) : null}

      {/* Outfit cards */}
      {!loading && outfits.length > 0 && (
        <View style={s.cardList}>
          {outfits.map((outfit, i) => (
            <OutfitCard key={outfit.id ?? i} outfit={outfit} accent={accent} />
          ))}
        </View>
      )}

      {/* Guest — show style analysis instead */}
      {result.guest && !loading && (
        <GuestAnalysis analysis={result.analysis} accent={accent} />
      )}

      {/* Signed in but no outfits yet (unlikely but safe) */}
      {!result.guest && !loading && outfits.length === 0 && !error && (
        <View style={s.section}>
          <Text variant="body" color="textSecondary" align="center">
            No looks generated yet.
          </Text>
        </View>
      )}

      <View style={s.bottomPad} />
    </Screen>
  );
}

function OutfitCard({ outfit, accent }: { outfit: OutfitRecommendation; accent: string }) {
  function handleShop() {
    const url = outfit.shopAllUrl ?? `https://www.amazon.com/s?k=${encodeURIComponent(outfit.name)}&tag=glimmr-20`;
    Linking.openURL(url);
  }

  return (
    <Card variant="elevated" padded={false}>
      {/* Image */}
      {outfit.imageUrl ? (
        <Image source={{ uri: outfit.imageUrl }} style={s.outfitImage} resizeMode="cover" />
      ) : (
        <View style={[s.outfitImagePlaceholder, { backgroundColor: featureAccent.outfit.soft + '33' }]} />
      )}

      <View style={s.outfitBody}>
        <Heading level={3}>{outfit.name}</Heading>

        <Text variant="body" color="textSecondary">{outfit.description}</Text>

        {/* Tags */}
        <View style={s.tags}>
          {outfit.occasion ? (
            <Chip label={outfit.occasion} selected={false} onPress={() => {}} feature="outfit" />
          ) : null}
          {outfit.season ? (
            <Chip label={outfit.season} selected={false} onPress={() => {}} feature="outfit" />
          ) : null}
        </View>

        {/* Style note */}
        {outfit.styleNotes ? (
          <Text variant="caption" color="softUmber">{outfit.styleNotes}</Text>
        ) : null}

        {/* Shop button */}
        <Button
          label="Shop this look"
          iconLeft={ShoppingBag}
          onPress={handleShop}
          variant="secondary"
        />
      </View>
    </Card>
  );
}

const HEX_PATTERN = /\s*\(?#?[0-9a-fA-F]{6}\)?/g;
function stripHex(text: string): string {
  return text.replace(HEX_PATTERN, '').replace(/\s+/g, ' ').trim();
}

function GuestAnalysis({ analysis, accent }: { analysis: StyleAnalysis; accent: string }) {
  const profile = (analysis.styleProfile ?? analysis.overallStyle) as string | undefined;
  const colorPalette = (analysis.colorPalette ?? analysis.dominantColors ?? []) as string[];
  const recommendations = Array.isArray(analysis.recommendations)
    ? analysis.recommendations as string[]
    : [];

  return (
    <View style={s.cardList}>
      {profile && (
        <Card variant="elevated" padded>
          <Text variant="label" color="softUmber">Style profile</Text>
          <View style={s.gap} />
          <Heading level={3}>{profile}</Heading>
          {analysis.skinTone && (
            <Text variant="body" color="textSecondary">Skin tone · {analysis.skinTone as string}</Text>
          )}
          {typeof analysis.confidence === 'number' && (
            <View style={s.confidenceRow}>
              <View style={[s.confidenceBar, { width: `${analysis.confidence}%` as any, backgroundColor: accent }]} />
              <Text variant="caption" color="textSecondary">{analysis.confidence}% confidence</Text>
            </View>
          )}
        </Card>
      )}

      {colorPalette.length > 0 && (
        <Card variant="elevated" padded>
          <Text variant="label" color="softUmber">Your palette</Text>
          <View style={s.gap} />
          <View style={s.swatches}>
            {colorPalette.map((color, i) => (
              <View key={i} style={[s.swatch, { backgroundColor: color }]} />
            ))}
          </View>
        </Card>
      )}

      {recommendations.length > 0 && (
        <Card variant="elevated" padded>
          <Text variant="label" color="softUmber">Style tips</Text>
          {recommendations.map((rec, i) => (
            <View key={i} style={[s.recRow, i > 0 && s.recBorder]}>
              <View style={[s.dot, { backgroundColor: accent }]} />
              <Text variant="body" style={s.recText}>
                {stripHex(typeof rec === 'string' ? rec : (rec as any).description ?? (rec as any).title ?? '')}
              </Text>
            </View>
          ))}
        </Card>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    gap: spacing.xs,
    paddingBottom: spacing.md,
  },
  loadingBox: {
    paddingVertical: spacing.xxxl,
    paddingHorizontal: spacing.xl,
    alignItems: 'center',
    gap: spacing.md,
  },
  section: {
    paddingHorizontal: spacing.lg,
    marginTop: spacing.lg,
    gap: spacing.sm,
    alignItems: 'center',
  },
  cardList: {
    paddingHorizontal: spacing.lg,
    gap: spacing.lg,
  },
  outfitImage: {
    width: '100%',
    aspectRatio: 3 / 4,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
  },
  outfitImagePlaceholder: {
    width: '100%',
    aspectRatio: 3 / 4,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
  },
  outfitBody: {
    padding: spacing.md,
    gap: spacing.sm,
  },
  tags: {
    flexDirection: 'row',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  gap: { height: spacing.xs },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  swatch: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  recRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  recBorder: { borderTopWidth: 1, borderTopColor: colors.borderSoft },
  dot: { width: 6, height: 6, borderRadius: radius.pill, marginTop: 6 },
  recText: { flex: 1 },
  confidenceRow: { marginTop: spacing.xs, gap: spacing.xs },
  confidenceBar: { height: 4, borderRadius: radius.pill },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
    backgroundColor: colors.background,
  },
  guestBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    backgroundColor: colors.warmBeige,
    borderRadius: radius.xl,
  },
  guestBannerText: { flex: 1 },
  bottomPad: { height: spacing.xl },
});
