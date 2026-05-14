import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  Check,
  ChevronLeft,
  Eye,
  Gem,
  Glasses,
  Heart,
  LogIn,
  Scissors,
  ShoppingBag,
  Sparkles,
  X,
} from 'lucide-react-native';
import Screen from '@/components/ui/Screen';
import TopBar from '@/components/ui/TopBar';
import ProfileAvatarButton from '@/components/ui/ProfileAvatarButton';
import Card from '@/components/ui/Card';
import Heading from '@/components/ui/Heading';
import Text from '@/components/ui/Text';
import Button from '@/components/ui/Button';
import Chip from '@/components/ui/Chip';
import {
  generateRecommendations,
  getRecommendations,
  HairSuit,
  OutfitRecommendation,
  ProductSuit,
  StyleAnalysis,
  StyleTips,
} from '@/lib/api';
import { colors, featureAccent, radius, spacing } from '@/lib/theme';

type ResultsTab = 'looks' | 'tips';

interface PendingResult {
  analysis: StyleAnalysis;
  sessionId?: string;
  guestResultId?: string;
  occasion?: string;
  guest: boolean;
  outfits?: OutfitRecommendation[];
}

function truncateToSentences(text: string, maxSentences = 1, maxChars = 140): string {
  if (!text) return '';
  const trimmed = text.trim();
  // Match sentences ending with . ! ? (followed by whitespace or end-of-string).
  const matches = trimmed.match(/[^.!?\n]+[.!?](?:\s+|$)/g);
  let out: string;
  if (!matches || matches.length <= maxSentences) {
    out = trimmed;
  } else {
    out = matches.slice(0, maxSentences).join('').trim();
  }
  if (out.length > maxChars) {
    const cut = out.substring(0, maxChars);
    const lastSpace = cut.lastIndexOf(' ');
    out = (lastSpace > 0 ? cut.substring(0, lastSpace) : cut).trim() + '…';
  }
  return out;
}

function dedupeByImageUrl<T extends { imageUrl?: string | null }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.filter(o => {
    if (!o.imageUrl) return true;
    if (seen.has(o.imageUrl)) return false;
    seen.add(o.imageUrl);
    return true;
  });
}

export default function OutfitResultsScreen() {
  const [result, setResult] = useState<PendingResult | null>(null);
  const [outfits, setOutfits] = useState<OutfitRecommendation[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<ResultsTab>('looks');

  useEffect(() => {
    AsyncStorage.getItem('glimmr_pending_result').then(raw => {
      if (!raw) return;
      const parsed: PendingResult = JSON.parse(raw);
      setResult(parsed);

      if (parsed.outfits && parsed.outfits.length > 0) {
        setOutfits(dedupeByImageUrl(parsed.outfits));
      } else if (!parsed.guest && parsed.sessionId) {
        fetchRecommendations(parsed.sessionId, parsed);
      }
    });
  }, []);

  async function fetchRecommendations(sessionId: string, base?: PendingResult) {
    setLoading(true);
    setError('');
    try {
      // Fast path: read previously-saved recommendations from DB (no AI call).
      const cached = await getRecommendations(sessionId);
      const cachedOutfits = cached.data.recommendations?.outfits ?? [];
      if (cachedOutfits.length > 0) {
        const deduped = dedupeByImageUrl(cachedOutfits);
        setOutfits(deduped);
        const merged: PendingResult = { ...(base ?? result!), outfits: deduped };
        await AsyncStorage.setItem('glimmr_pending_result', JSON.stringify(merged));
        return;
      }
      // Fallback: no recommendations yet → generate fresh (calls AI, slow).
      const res = await generateRecommendations(sessionId);
      const fetched = dedupeByImageUrl(res.data.session.recommendations?.outfits ?? []);
      setOutfits(fetched);
      const merged: PendingResult = { ...(base ?? result!), outfits: fetched };
      await AsyncStorage.setItem('glimmr_pending_result', JSON.stringify(merged));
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
        <TopBar variant="wordmark" leftAction={{ icon: ChevronLeft, onPress: () => router.back() }} rightAction={<ProfileAvatarButton />} />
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
        rightAction={<ProfileAvatarButton />}
      />

      {/* Header */}
      <View style={s.header}>
        <Text variant="label" color="terracotta">
          {result.occasion ? result.occasion.toLowerCase() : 'outfit'} · {profile}
        </Text>
        <Heading level={1}>
          {activeTab === 'tips'
            ? 'Your style tips'
            : loading
            ? 'Finding your looks…'
            : count > 0
            ? `${count} look${count === 1 ? '' : 's'} for you`
            : result.guest
            ? 'Your style, decoded'
            : 'Your looks'}
        </Heading>
      </View>

      {/* Tabs */}
      <View style={s.pillsRow}>
        <TabPill
          label="Looks for you"
          selected={activeTab === 'looks'}
          onPress={() => setActiveTab('looks')}
          accent={accent}
        />
        <TabPill
          label="Style Tips"
          selected={activeTab === 'tips'}
          onPress={() => setActiveTab('tips')}
          accent={accent}
        />
      </View>

      {/* Looks tab */}
      {activeTab === 'looks' && (
        <>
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

          {!loading && error ? (
            <View style={s.section}>
              <Text variant="body" color="textSecondary" align="center">{error}</Text>
              {result.sessionId && (
                <Button label="Retry" variant="secondary"
                  onPress={() => fetchRecommendations(result.sessionId!)} />
              )}
            </View>
          ) : null}

          {!loading && outfits.length > 0 && (
            <View style={s.cardList}>
              <View style={s.disclaimer}>
                <Text variant="caption" color="textSecondary" align="center">
                  Some images are AI-generated previews where product photos aren't available. Tap items to shop real products.
                </Text>
              </View>
              {outfits.map((outfit, i) => (
                <OutfitCard key={outfit.id ?? i} outfit={outfit} accent={accent} />
              ))}
            </View>
          )}

          {result.guest && !loading && (
            <GuestAnalysis analysis={result.analysis} accent={accent} />
          )}

          {!result.guest && !loading && outfits.length === 0 && !error && (
            <View style={s.section}>
              <Text variant="body" color="textSecondary" align="center">
                No looks generated yet.
              </Text>
            </View>
          )}
        </>
      )}

      {/* Style Tips tab */}
      {activeTab === 'tips' && (
        result.analysis.styleTips
          ? <StyleTipsSections styleTips={result.analysis.styleTips} accent={accent} />
          : <View style={s.tipsEmpty}>
              <Text variant="body" color="textSecondary" align="center">
                Style tips not available for this analysis.
              </Text>
            </View>
      )}

      <View style={s.bottomPad} />
    </Screen>
  );
}

type LucideIcon = React.ComponentType<{ size?: number; color?: string }>;

function StyleTipsSections({ styleTips, accent }: { styleTips: StyleTips; accent: string }) {
  const [hairLightboxUri, setHairLightboxUri] = useState<string | null>(null);

  return (
    <View style={s.cardList}>
      {styleTips.hairstyle && (
        <TipSection
          title="Hairstyle"
          icon={Scissors}
          accent={accent}
          why={styleTips.hairstyle.why}
          suits={styleTips.hairstyle.suits}
          avoid={styleTips.hairstyle.avoid}
          onHairCardPress={(uri) => setHairLightboxUri(uri)}
        />
      )}

      {styleTips.eyewear && (
        <TipSection
          title="Eyewear"
          icon={Glasses}
          accent={accent}
          why={styleTips.eyewear.why}
          suits={styleTips.eyewear.suits}
          avoid={styleTips.eyewear.avoid}
        />
      )}

      {styleTips.jewelry && (
        <TipSection
          title="Jewelry"
          icon={Gem}
          accent={accent}
          why={styleTips.jewelry.why}
          suits={styleTips.jewelry.suits}
          avoid={styleTips.jewelry.avoid}
        />
      )}

      {styleTips.makeup?.complexion ? (
        <Card variant="default" padded>
          <View style={s.tipSectionHeader}>
            <Sparkles size={24} color={accent} />
            <Heading level={3}>Complexion</Heading>
          </View>
          <Text variant="bodySmall" color="textSecondary" style={s.tipWhy}>
            {styleTips.makeup.complexion}
          </Text>
        </Card>
      ) : null}

      {styleTips.makeup?.lips && (
        <TipSection
          title="Lip colors"
          icon={Heart}
          accent={accent}
          why={styleTips.makeup.lips.why}
          suits={styleTips.makeup.lips.suits}
          avoid={styleTips.makeup.lips.avoid}
        />
      )}

      {styleTips.makeup?.eyes && (
        <TipSection
          title="Eye makeup"
          icon={Eye}
          accent={accent}
          why={styleTips.makeup.eyes.why}
          suits={styleTips.makeup.eyes.suits}
          avoid={styleTips.makeup.eyes.avoid}
        />
      )}

      <Modal
        visible={!!hairLightboxUri}
        transparent
        animationType="fade"
        onRequestClose={() => setHairLightboxUri(null)}
      >
        <Pressable style={s.lightboxBackdrop} onPress={() => setHairLightboxUri(null)}>
          {hairLightboxUri ? (
            <Image source={{ uri: hairLightboxUri }} style={s.lightboxImage} resizeMode="contain" />
          ) : null}
        </Pressable>
      </Modal>
    </View>
  );
}

function TipSection({
  title,
  icon: Icon,
  accent,
  why,
  suits,
  avoid,
  onHairCardPress,
}: {
  title: string;
  icon: LucideIcon;
  accent: string;
  why?: string;
  suits: Array<HairSuit | ProductSuit>;
  avoid: string[];
  onHairCardPress?: (uri: string) => void;
}) {
  const hasSuits = suits && suits.length > 0;
  const hasAvoid = avoid && avoid.length > 0;
  if (!hasSuits && !hasAvoid) return null;

  return (
    <Card variant="default" padded>
      <View style={s.tipSectionHeader}>
        <Icon size={24} color={accent} />
        <Heading level={3}>{title}</Heading>
      </View>

      {why ? (
        <Text variant="bodySmall" color="textSecondary" style={s.tipWhy}>
          {why}
        </Text>
      ) : null}

      {hasSuits && (
        <View style={s.tipSubsection}>
          <View style={s.tipSubheadRow}>
            <Check size={14} color={accent} />
            <Text variant="label" color="softUmber">Works for you</Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={s.tipCardsRow}
          >
            {suits.map((suit, i) => (
              <TipCard
                key={i}
                suit={suit}
                onHairPress={onHairCardPress}
              />
            ))}
          </ScrollView>
        </View>
      )}

      {hasAvoid && (
        <View style={s.tipSubsection}>
          <View style={s.tipSubheadRow}>
            <X size={14} color={colors.dangerMuted} />
            <Text variant="label" color="softUmber">Avoid</Text>
          </View>
          <View style={s.avoidList}>
            {avoid.map((item, i) => (
              <View key={i} style={s.avoidRow}>
                <View style={s.avoidDot} />
                <Text variant="body" color="textSecondary" style={s.avoidText}>
                  {item}
                </Text>
              </View>
            ))}
          </View>
        </View>
      )}
    </Card>
  );
}

function TipCard({
  suit,
  onHairPress,
}: {
  suit: HairSuit | ProductSuit;
  onHairPress?: (uri: string) => void;
}) {
  const purchaseUrl = (suit as ProductSuit).purchaseUrl;

  function handlePress() {
    if (purchaseUrl) {
      Linking.openURL(purchaseUrl);
    } else if (suit.imageUrl && onHairPress) {
      onHairPress(suit.imageUrl);
    }
  }

  return (
    <Pressable onPress={handlePress} style={s.tipCard}>
      {suit.imageUrl ? (
        <Image source={{ uri: suit.imageUrl }} style={s.tipCardImage} resizeMode="cover" />
      ) : (
        <View style={[s.tipCardImage, s.tipCardPlaceholder]} />
      )}
      <Text variant="bodySmall" numberOfLines={2} style={s.tipCardLabel}>
        {suit.text}
      </Text>
    </Pressable>
  );
}

function TabPill({
  label,
  selected,
  onPress,
  accent,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  accent: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[
        s.pill,
        selected
          ? { borderColor: accent, backgroundColor: accent + '14' }
          : { borderColor: colors.borderSoft, backgroundColor: 'transparent' },
      ]}
    >
      <Text
        variant="bodyMedium"
        style={selected ? { color: accent } : { color: colors.textSecondary }}
      >
        {label}
      </Text>
    </Pressable>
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

        <Text variant="body" color="textSecondary" numberOfLines={2}>{truncateToSentences(outfit.description, 1)}</Text>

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
  pillsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  pill: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  tipsEmpty: {
    paddingVertical: spacing.xxxl,
    paddingHorizontal: spacing.xl,
    alignItems: 'center',
    gap: spacing.sm,
  },
  tipSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  tipWhy: {
    fontStyle: 'italic',
    marginTop: spacing.xs,
  },
  tipSubsection: {
    marginTop: spacing.md,
    gap: spacing.sm,
  },
  tipSubheadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  tipCardsRow: {
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  tipCard: {
    width: 140,
    gap: spacing.xs,
  },
  tipCardImage: {
    width: 140,
    height: 140,
    borderRadius: radius.lg,
    backgroundColor: colors.warmBeige,
  },
  tipCardPlaceholder: {
    backgroundColor: colors.warmBeige,
  },
  tipCardLabel: {
    paddingHorizontal: spacing.xs,
  },
  avoidList: {
    gap: spacing.xs,
  },
  avoidRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  avoidDot: {
    width: 6,
    height: 6,
    borderRadius: radius.pill,
    marginTop: 9,
    backgroundColor: colors.dangerMuted,
  },
  avoidText: {
    flex: 1,
  },
  lightboxBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  lightboxImage: {
    width: '100%',
    height: '100%',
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
  disclaimer: {
    paddingHorizontal: spacing.sm,
    paddingBottom: spacing.xs,
    opacity: 0.85,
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
