import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import {
  BookOpen,
  ChevronLeft,
  Download,
  MapPin,
  RefreshCw,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  X,
} from 'lucide-react-native';
import Screen from '@/components/ui/Screen';
import TopBar from '@/components/ui/TopBar';
import Card from '@/components/ui/Card';
import Heading from '@/components/ui/Heading';
import Text from '@/components/ui/Text';
import Chip from '@/components/ui/Chip';
import Button from '@/components/ui/Button';
import ProfileAvatarButton from '@/components/ui/ProfileAvatarButton';
import {
  ApiError,
  customizeHennaDesign,
  getHennaDesign,
  HennaArtistRec,
  HennaCustomization,
  HennaDIYTutorial,
  HennaSkinAnalysis,
  HennaSuggestedDesign,
  rateDesign,
  regenerateHennaDesign,
} from '@/lib/api';
import { colors, featureAccent, radius, spacing, typography } from '@/lib/theme';

function truncateToSentences(text: string | undefined | null, max: number): string {
  if (!text) return '';
  const matches = text.match(/[^.!?]+[.!?]+\s*/g);
  if (!matches || matches.length <= max) return text.trim();
  return matches.slice(0, max).join('').trim();
}

function dedupeByImageUrl<T extends { imageUrl?: string | null }>(designs: T[]): T[] {
  const seen = new Set<string>();
  return designs.filter(d => {
    if (!d.imageUrl) return true;
    if (seen.has(d.imageUrl)) return false;
    seen.add(d.imageUrl);
    return true;
  });
}

// Mirrors the desktop guard (frontend henna results): only surface skin
// analysis when we actually have a usable skin tone + predicted colour.
function hasUsableSkinAnalysis(sa: HennaSkinAnalysis | null): sa is HennaSkinAnalysis {
  if (!sa) return false;
  const tone = (sa.skinTone || '').trim().toLowerCase();
  const color = (sa.predictedHennaColor || '').trim();
  return tone !== '' && tone !== 'null' && tone !== 'n/a' && color !== '';
}

const DENSITY_OPTIONS = [
  { value: 'minimal', label: 'Minimal' },
  { value: 'moderate', label: 'Moderate' },
  { value: 'dense', label: 'Dense' },
  { value: 'bridal_full', label: 'Bridal full' },
] as const;

const STYLE_OPTIONS = [
  { value: 'traditional', label: 'Traditional' },
  { value: 'arabic', label: 'Arabic' },
  { value: 'moroccan', label: 'Moroccan' },
  { value: 'indo_arabic', label: 'Indo-Arabic' },
  { value: 'modern', label: 'Modern' },
  { value: 'minimalist', label: 'Minimalist' },
] as const;

// Flat pattern presets. ids MUST match backend PATTERN_LABELS keys
// (backend/routes/henna.js buildCustomizedEditPrompt) so they resolve to
// real motif names in the edit prompt. Sent as customization.globalPatterns
// — mobile intentionally has no per-zone editor (desktop-only).
const PATTERN_OPTIONS = [
  { value: 'mandala', label: 'Mandala' },
  { value: 'paisley', label: 'Paisley' },
  { value: 'lotus', label: 'Lotus' },
  { value: 'peacock', label: 'Peacock' },
  { value: 'elephant', label: 'Elephant' },
  { value: 'mango', label: 'Mango' },
  { value: 'sun', label: 'Sun' },
  { value: 'moon', label: 'Moon & Stars' },
  { value: 'butterfly', label: 'Butterfly' },
  { value: 'bird', label: 'Bird' },
  { value: 'vine', label: 'Vines' },
  { value: 'floral', label: 'Floral' },
  { value: 'rose', label: 'Rose' },
  { value: 'bells', label: 'Bells' },
  { value: 'fish', label: 'Fish' },
  { value: 'kalash', label: 'Kalash' },
  { value: 'geometric', label: 'Geometric' },
  { value: 'dots', label: 'Dots' },
  { value: 'leaves', label: 'Leaves' },
  { value: 'arabic_trail', label: 'Arabic Trail' },
  { value: 'swirl', label: 'Swirls' },
  { value: 'checks', label: 'Checkered' },
  { value: 'jaali', label: 'Jaali/Mesh' },
] as const;

export default function HennaResultsScreen() {
  const { designId } = useLocalSearchParams<{ designId: string }>();
  const [designs, setDesigns] = useState<HennaSuggestedDesign[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [tutorial, setTutorial] = useState<HennaDIYTutorial | null>(null);
  const [artists, setArtists] = useState<HennaArtistRec[]>([]);
  const [skinAnalysis, setSkinAnalysis] = useState<HennaSkinAnalysis | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [regenerating, setRegenerating] = useState(false);
  const [customizing, setCustomizing] = useState(false);
  const [showCustomizer, setShowCustomizer] = useState(false);
  const [ratings, setRatings] = useState<{ [imageUrl: string]: 'like' | 'dislike' }>({});

  useEffect(() => {
    if (!designId) {
      setError('Missing design id.');
      setLoading(false);
      return;
    }
    load(designId);
  }, [designId]);

  async function load(id: string) {
    setLoading(true);
    setError('');
    try {
      const res = await getHennaDesign(id);
      setDesigns(dedupeByImageUrl(res.data.suggestedDesigns ?? []));
      setTutorial(res.data.diyTutorial ?? null);
      setArtists(res.data.artistRecommendations ?? []);
      setSkinAnalysis(res.data.analysis?.skinAnalysis ?? null);
    } catch (err) {
      if (err instanceof ApiError) setError(err.message);
      else setError('Could not load designs.');
    } finally {
      setLoading(false);
    }
  }

  async function handleRate(ratingType: 'like' | 'dislike') {
    if (!designId) return;
    const url = designs[selectedIndex]?.imageUrl;
    if (!url) return;
    setRatings(prev => ({ ...prev, [url]: ratingType }));
    try {
      await rateDesign({
        designId,
        designType: 'henna',
        imageUrl: url,
        ratingType,
      });
    } catch {
      setRatings(prev => {
        const { [url]: _removed, ...rest } = prev;
        return rest;
      });
    }
  }

  async function handleDownload() {
    const url = designs[selectedIndex]?.imageUrl;
    if (!url) {
      Alert.alert('No image', 'This design has no image yet.');
      return;
    }
    const ok = await Linking.canOpenURL(url);
    if (!ok) {
      Alert.alert('Cannot open image', 'Could not open the image URL.');
      return;
    }
    Linking.openURL(url);
  }

  async function handleRegenerate() {
    if (!designId) return;
    setRegenerating(true);
    try {
      const res = await regenerateHennaDesign(designId, selectedIndex);
      setDesigns(prev => prev.map((d, i) =>
        i === selectedIndex
          ? { ...d, imageUrl: res.data.imageUrl, alternativeImages: res.data.alternativeImages }
          : d
      ));
    } catch (err) {
      Alert.alert('Regenerate failed', err instanceof ApiError ? err.message : 'Please try again.');
    } finally {
      setRegenerating(false);
    }
  }

  async function handleCustomize(custom: HennaCustomization) {
    if (!designId) return;
    setCustomizing(true);
    try {
      const res = await customizeHennaDesign(designId, selectedIndex, custom);
      setDesigns(prev => prev.map((d, i) =>
        i === selectedIndex ? { ...d, ...res.data.updatedDesign } : d
      ));
      setShowCustomizer(false);
    } catch (err) {
      Alert.alert('Customize failed', err instanceof ApiError ? err.message : 'Please try again.');
    } finally {
      setCustomizing(false);
    }
  }

  const accent = featureAccent.henna.primary;
  const hero = designs[selectedIndex];
  const others = designs.filter((_, i) => i !== selectedIndex);

  return (
    <Screen scroll padded={false}>
      <TopBar
        variant="wordmark"
        leftAction={{ icon: ChevronLeft, onPress: () => router.back() }}
        rightAction={<ProfileAvatarButton />}
      />

      <View style={s.header}>
        <Text variant="label" color="amethyst">your personalized henna design</Text>
        <Heading level={1}>
          {loading
            ? 'Loading…'
            : designs.length > 0
            ? hero?.title ?? 'Your design'
            : 'No designs yet'}
        </Heading>
      </View>

      {loading && (
        <View style={s.loadingBox}>
          <ActivityIndicator size="large" color={accent} />
        </View>
      )}

      {!loading && error ? (
        <View style={s.errorBox}>
          <Text variant="body" color="textSecondary" align="center">{error}</Text>
          {designId ? (
            <Button label="Retry" variant="secondary" onPress={() => load(designId)} />
          ) : null}
        </View>
      ) : null}

      {!loading && hero && (
        <>
          <View style={s.cardList}>
            <HeroDesignCard
              design={hero}
              regenerating={regenerating}
            />

            <View style={s.actionRow}>
              <Pressable
                onPress={handleDownload}
                style={({ pressed }) => [s.actionBtn, pressed && s.actionBtnPressed]}
                disabled={regenerating || customizing}
              >
                <Download size={18} color={accent} />
                <Text variant="bodySmallMedium" color="amethyst">Download</Text>
              </Pressable>
              <Pressable
                onPress={handleRegenerate}
                style={({ pressed }) => [s.actionBtn, pressed && s.actionBtnPressed]}
                disabled={regenerating || customizing}
              >
                {regenerating
                  ? <ActivityIndicator size="small" color={accent} />
                  : <RefreshCw size={18} color={accent} />}
                <Text variant="bodySmallMedium" color="amethyst">Regenerate</Text>
              </Pressable>
              <Pressable
                onPress={() => setShowCustomizer(true)}
                style={({ pressed }) => [s.actionBtn, s.actionBtnPrimary, pressed && s.actionBtnPressed]}
                disabled={regenerating || customizing}
              >
                <Sparkles size={18} color={colors.textInverse} />
                <Text variant="bodySmallMedium" color="textInverse">Customize</Text>
              </Pressable>
            </View>

            <View style={s.ratingRow}>
              <Text variant="bodySmall" color="textSecondary">How's this design?</Text>
              <View style={s.ratingBtns}>
                <Pressable
                  onPress={() => handleRate('like')}
                  hitSlop={6}
                  style={({ pressed }) => [
                    s.ratingBtn,
                    hero?.imageUrl && ratings[hero.imageUrl] === 'like' && s.ratingBtnLikeActive,
                    pressed && s.actionBtnPressed,
                  ]}
                >
                  <ThumbsUp
                    size={18}
                    color={hero?.imageUrl && ratings[hero.imageUrl] === 'like' ? colors.success : colors.textSecondary}
                  />
                </Pressable>
                <Pressable
                  onPress={() => handleRate('dislike')}
                  hitSlop={6}
                  style={({ pressed }) => [
                    s.ratingBtn,
                    hero?.imageUrl && ratings[hero.imageUrl] === 'dislike' && s.ratingBtnDislikeActive,
                    pressed && s.actionBtnPressed,
                  ]}
                >
                  <ThumbsDown
                    size={18}
                    color={hero?.imageUrl && ratings[hero.imageUrl] === 'dislike' ? colors.dangerMuted : colors.textSecondary}
                  />
                </Pressable>
              </View>
            </View>

            <View style={s.linkRow}>
              {tutorial ? (
                <Pressable
                  onPress={() => router.push({ pathname: '/henna-tutorial', params: { designId: designId ?? '' } })}
                  style={({ pressed }) => [s.linkBtn, pressed && s.actionBtnPressed]}
                >
                  <BookOpen size={16} color={accent} />
                  <Text variant="bodySmallMedium" color="amethyst">View DIY tutorial</Text>
                </Pressable>
              ) : null}
              {artists.length > 0 ? (
                <Pressable
                  onPress={() => router.push({ pathname: '/henna-artists', params: { designId: designId ?? '' } })}
                  style={({ pressed }) => [s.linkBtn, pressed && s.actionBtnPressed]}
                >
                  <MapPin size={16} color={accent} />
                  <Text variant="bodySmallMedium" color="amethyst">Find artists ({artists.length})</Text>
                </Pressable>
              ) : null}
            </View>
          </View>

          {others.length > 0 && (
            <View style={s.othersBlock}>
              <View style={s.othersHeader}>
                <Text variant="label" color="softUmber">Other designs</Text>
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={s.othersScroll}
              >
                {designs.map((d, i) =>
                  i === selectedIndex ? null : (
                    <OtherDesignThumb
                      key={i}
                      design={d}
                      onPress={() => setSelectedIndex(i)}
                    />
                  )
                )}
              </ScrollView>
            </View>
          )}

          {hasUsableSkinAnalysis(skinAnalysis) && (
            <View style={s.skinBlock}>
              <Card variant="elevated" padded>
                <Heading level={3}>✨ Your skin analysis</Heading>
                <View style={s.skinRows}>
                  {skinAnalysis.skinTone ? (
                    <View style={s.skinRow}>
                      <Text variant="caption" color="textMuted">Skin tone</Text>
                      <Text variant="bodyMedium">{skinAnalysis.skinTone}</Text>
                    </View>
                  ) : null}
                  {skinAnalysis.undertones ? (
                    <View style={s.skinRow}>
                      <Text variant="caption" color="textMuted">Undertones</Text>
                      <Text variant="bodyMedium">{skinAnalysis.undertones}</Text>
                    </View>
                  ) : null}
                  {skinAnalysis.predictedHennaColor ? (
                    <View style={s.skinRow}>
                      <Text variant="caption" color="textMuted">Predicted henna colour</Text>
                      <Text variant="bodyMedium">{skinAnalysis.predictedHennaColor}</Text>
                    </View>
                  ) : null}
                </View>
                {skinAnalysis.hennaQualityRecommendation ? (
                  <View style={s.skinRec}>
                    <Text variant="caption" color="softUmber">Recommendation</Text>
                    <Text variant="bodySmall" color="textSecondary">
                      {skinAnalysis.hennaQualityRecommendation}
                    </Text>
                  </View>
                ) : null}
              </Card>
            </View>
          )}
        </>
      )}

      <View style={s.bottomPad} />

      <CustomizerModal
        visible={showCustomizer}
        currentDesign={hero}
        onClose={() => setShowCustomizer(false)}
        onApply={handleCustomize}
        applying={customizing}
      />
    </Screen>
  );
}

function HeroDesignCard({
  design,
  regenerating,
}: {
  design: HennaSuggestedDesign;
  regenerating: boolean;
}) {
  const { width: screenWidth } = useWindowDimensions();
  const cardImageWidth = screenWidth - spacing.lg * 2;

  const allImages: string[] = [];
  if (design.imageUrl) allImages.push(design.imageUrl);
  if (design.alternativeImages) {
    design.alternativeImages.forEach(url => {
      if (url && !allImages.includes(url)) allImages.push(url);
    });
  }

  return (
    <Card variant="elevated" padded={false}>
      <View>
        {allImages.length === 0 ? (
          <View style={[s.heroImage, s.imagePlaceholder]} />
        ) : allImages.length === 1 ? (
          <Image source={{ uri: allImages[0] }} style={s.heroImage} resizeMode="cover" />
        ) : (
          <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false}>
            {allImages.map((url, i) => (
              <Image
                key={i}
                source={{ uri: url }}
                style={{
                  width: cardImageWidth,
                  aspectRatio: 1,
                  backgroundColor: colors.warmBeige,
                }}
                resizeMode="cover"
              />
            ))}
          </ScrollView>
        )}

        {regenerating && (
          <View style={s.imageOverlay}>
            <ActivityIndicator size="large" color={colors.textInverse} />
            <Text variant="bodySmallMedium" color="textInverse">Regenerating…</Text>
          </View>
        )}
      </View>

      <View style={s.cardBody}>
        <Heading level={3}>{design.title}</Heading>
        <Text variant="body" color="textSecondary">{truncateToSentences(design.description, 2)}</Text>

        <View style={s.tags}>
          {design.bodyPart ? (
            <Chip label={design.bodyPart} selected={false} onPress={() => {}} feature="henna" size="small" />
          ) : null}
          {design.complexity ? (
            <Chip label={design.complexity} selected={false} onPress={() => {}} feature="henna" size="small" />
          ) : null}
          {design.culturalOrigin ? (
            <Chip label={design.culturalOrigin} selected={false} onPress={() => {}} feature="henna" size="small" />
          ) : null}
        </View>

        {design.estimatedTime ? (
          <Text variant="caption" color="softUmber">⏱ {design.estimatedTime}</Text>
        ) : null}
      </View>
    </Card>
  );
}

function OtherDesignThumb({
  design,
  onPress,
}: {
  design: HennaSuggestedDesign;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.thumb, pressed && { opacity: 0.85 }]}>
      {design.imageUrl ? (
        <Image source={{ uri: design.imageUrl }} style={s.thumbImage} resizeMode="cover" />
      ) : (
        <View style={[s.thumbImage, s.imagePlaceholder]} />
      )}
      <View style={s.thumbLabel}>
        <Text variant="caption" numberOfLines={2}>{design.title}</Text>
      </View>
    </Pressable>
  );
}

function CustomizerModal({
  visible,
  currentDesign,
  onClose,
  onApply,
  applying,
}: {
  visible: boolean;
  currentDesign?: HennaSuggestedDesign;
  onClose: () => void;
  onApply: (c: HennaCustomization) => void;
  applying: boolean;
}) {
  const [density, setDensity] = useState<string>('moderate');
  const [styles, setStyles] = useState<string[]>(['traditional']);
  const [patterns, setPatterns] = useState<string[]>([]);
  const [customText, setCustomText] = useState('');

  useEffect(() => {
    if (visible) {
      setDensity('moderate');
      setStyles(currentDesign?.culturalOrigin ? [currentDesign.culturalOrigin] : ['traditional']);
      setPatterns([]);
      setCustomText('');
    }
  }, [visible, currentDesign?.culturalOrigin]);

  function toggleStyle(value: string) {
    setStyles(prev => prev.includes(value) ? prev.filter(s => s !== value) : [...prev, value]);
  }

  function togglePattern(value: string) {
    setPatterns(prev => prev.includes(value) ? prev.filter(p => p !== value) : [...prev, value]);
  }

  function handleApplyPress() {
    onApply({
      zones: {},
      density,
      styles,
      globalPatterns: patterns,
      customText: customText.trim(),
    });
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={s.modalRoot}
      >
        <View style={s.modalHeader}>
          <Pressable onPress={onClose} hitSlop={8} style={s.modalClose}>
            <X size={22} color={colors.deepUmber} />
          </Pressable>
          <Heading level={3}>Customize</Heading>
          <View style={s.modalHeaderSpacer} />
        </View>

        <ScrollView
          style={s.modalScroll}
          contentContainerStyle={s.modalScrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <Text variant="bodySmall" color="textSecondary">
            Tweak density and style, or describe specific changes you want. We'll edit the existing design rather than start over.
          </Text>

          <View style={s.modalSection}>
            <Text variant="label" color="softUmber">Density</Text>
            <View style={s.chipsWrap}>
              {DENSITY_OPTIONS.map(opt => (
                <Chip
                  key={opt.value}
                  label={opt.label}
                  selected={density === opt.value}
                  onPress={() => setDensity(opt.value)}
                  feature="henna"
                  size="small"
                />
              ))}
            </View>
          </View>

          <View style={s.modalSection}>
            <Text variant="label" color="softUmber">Style</Text>
            <View style={s.chipsWrap}>
              {STYLE_OPTIONS.map(opt => (
                <Chip
                  key={opt.value}
                  label={opt.label}
                  selected={styles.includes(opt.value)}
                  onPress={() => toggleStyle(opt.value)}
                  feature="henna"
                  size="small"
                />
              ))}
            </View>
          </View>

          <View style={s.modalSection}>
            <Text variant="label" color="softUmber">Patterns</Text>
            <Text variant="caption" color="textMuted">
              Add motifs to weave into the design. Leave empty to keep it as-is.
            </Text>
            <View style={s.chipsWrap}>
              {PATTERN_OPTIONS.map(opt => (
                <Chip
                  key={opt.value}
                  label={opt.label}
                  selected={patterns.includes(opt.value)}
                  onPress={() => togglePattern(opt.value)}
                  feature="henna"
                  size="small"
                />
              ))}
            </View>
          </View>

          <View style={s.modalSection}>
            <Text variant="label" color="softUmber">Custom instructions</Text>
            <TextInput
              value={customText}
              onChangeText={setCustomText}
              multiline
              numberOfLines={4}
              placeholder="e.g. make the center mandala larger, add peacock motifs on the fingers, keep wrist band minimal"
              placeholderTextColor={colors.textMuted}
              style={s.textArea}
            />
          </View>
        </ScrollView>

        <View style={s.modalFooter}>
          <Button
            label={applying ? 'Editing design…' : 'Apply changes'}
            onPress={handleApplyPress}
            feature="henna"
            loading={applying}
            disabled={applying}
          />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const s = StyleSheet.create({
  skinBlock: {
    paddingHorizontal: spacing.lg,
    marginTop: spacing.lg,
  },
  skinRows: {
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  skinRow: {
    gap: 2,
  },
  skinRec: {
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.amethystSoft + '40',
    gap: spacing.xs,
  },
  header: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
    gap: spacing.xs,
  },
  loadingBox: {
    paddingVertical: spacing.xxxl,
    alignItems: 'center',
  },
  errorBox: {
    paddingVertical: spacing.xxxl,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    gap: spacing.md,
  },
  cardList: {
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
  },
  heroImage: {
    width: '100%',
    aspectRatio: 1,
    backgroundColor: colors.warmBeige,
  },
  imageOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(45,27,14,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  imagePlaceholder: {
    backgroundColor: colors.warmBeige,
  },
  cardBody: {
    padding: spacing.md,
    gap: spacing.sm,
  },
  tags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  actionRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: featureAccent.henna.primary,
    backgroundColor: colors.surface,
  },
  actionBtnPrimary: {
    backgroundColor: featureAccent.henna.primary,
    borderColor: featureAccent.henna.primary,
  },
  actionBtnPressed: {
    opacity: 0.85,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xs,
    paddingTop: spacing.xs,
  },
  ratingBtns: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  ratingBtn: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ratingBtnLikeActive: {
    borderColor: colors.success,
    backgroundColor: colors.peacockSoft,
  },
  ratingBtnDislikeActive: {
    borderColor: colors.dangerMuted,
    backgroundColor: colors.dangerSoft,
  },
  linkRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    paddingTop: spacing.sm,
  },
  linkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.amethystSoft + '40',
  },
  othersBlock: {
    marginTop: spacing.lg,
    gap: spacing.sm,
  },
  othersHeader: {
    paddingHorizontal: spacing.lg,
  },
  othersScroll: {
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
  },
  thumb: {
    width: 140,
    gap: spacing.xs,
  },
  thumbImage: {
    width: 140,
    height: 140,
    borderRadius: radius.lg,
    backgroundColor: colors.warmBeige,
  },
  thumbLabel: {
    paddingHorizontal: spacing.xs,
  },
  bottomPad: {
    height: spacing.xl,
  },

  modalRoot: {
    flex: 1,
    backgroundColor: colors.background,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  modalClose: {
    width: 32,
    alignItems: 'flex-start',
  },
  modalHeaderSpacer: {
    width: 32,
  },
  modalScroll: {
    flex: 1,
  },
  modalScrollContent: {
    padding: spacing.lg,
    gap: spacing.lg,
  },
  modalSection: {
    gap: spacing.sm,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  textArea: {
    minHeight: 100,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    borderRadius: radius.md,
    padding: spacing.md,
    backgroundColor: colors.surface,
    color: colors.textPrimary,
    textAlignVertical: 'top',
    ...typography.body,
  },
  modalFooter: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.borderSoft,
    backgroundColor: colors.surface,
  },
});
