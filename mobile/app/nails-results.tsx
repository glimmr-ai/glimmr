import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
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
import * as MediaLibrary from 'expo-media-library';
import * as FileSystem from 'expo-file-system/legacy';
import {
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  Download,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  Store,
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
  customizeNailDesign,
  getNailDesign,
  NailCustomization,
  NailProductRec,
  NailSalonRec,
  NailSkinAnalysis,
  NailSuggestedDesign,
  rateDesign,
  regenerateNailDesign,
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

const SHAPE_OPTIONS = [
  { value: 'square', label: 'Square' },
  { value: 'round', label: 'Round' },
  { value: 'oval', label: 'Oval' },
  { value: 'almond', label: 'Almond' },
  { value: 'stiletto', label: 'Stiletto' },
  { value: 'coffin', label: 'Coffin' },
  { value: 'squoval', label: 'Squoval' },
] as const;

const LENGTH_OPTIONS = [
  { value: 'natural', label: 'Natural' },
  { value: 'short', label: 'Short' },
  { value: 'medium', label: 'Medium' },
  { value: 'long', label: 'Long' },
  { value: 'extra_long', label: 'Extra long' },
] as const;

const FINISH_OPTIONS = [
  { value: 'glossy', label: 'Glossy' },
  { value: 'matte', label: 'Matte' },
  { value: 'shimmer', label: 'Shimmer' },
  { value: 'chrome', label: 'Chrome' },
  { value: 'glitter', label: 'Glitter' },
  { value: 'holographic', label: 'Holographic' },
] as const;

const STYLE_OPTIONS = [
  { value: 'classic', label: 'Classic' },
  { value: 'minimalist', label: 'Minimalist' },
  { value: 'maximalist', label: 'Maximalist' },
  { value: 'bridal', label: 'Bridal' },
  { value: 'glam', label: 'Glam' },
  { value: 'everyday', label: 'Everyday' },
  { value: 'artistic', label: 'Artistic' },
  { value: 'vintage', label: 'Vintage' },
] as const;

export default function NailsResultsScreen() {
  const { designId } = useLocalSearchParams<{ designId: string }>();
  const [designs, setDesigns] = useState<NailSuggestedDesign[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [skinAnalysis, setSkinAnalysis] = useState<NailSkinAnalysis | null>(null);
  const [salons, setSalons] = useState<NailSalonRec[]>([]);
  const [products, setProducts] = useState<NailProductRec[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [regenerating, setRegenerating] = useState(false);
  const [customizing, setCustomizing] = useState(false);
  const [downloading, setDownloading] = useState(false);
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
      const res = await getNailDesign(id);
      setDesigns(dedupeByImageUrl(res.data.suggestedDesigns ?? []));
      setSkinAnalysis(res.data.analysis?.skinAnalysis ?? null);
      setSalons(res.data.salonRecommendations ?? []);
      setProducts(res.data.productRecommendations ?? []);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load designs.');
    } finally {
      setLoading(false);
    }
  }

  async function handleDownload() {
    const url = designs[selectedIndex]?.imageUrl;
    if (!url) {
      Alert.alert('No image', 'This design has no image yet.');
      return;
    }
    setDownloading(true);
    let localUri: string | null = null;
    try {
      const perm = await MediaLibrary.requestPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Permission needed', 'Allow photo library access to save this design.');
        return;
      }
      const fileUri = `${FileSystem.cacheDirectory ?? ''}glimmr-nail-${Date.now()}.jpg`;
      const dl = await FileSystem.downloadAsync(url, fileUri);
      localUri = dl.uri;
      await MediaLibrary.saveToLibraryAsync(localUri);
      Alert.alert('Saved', 'Design saved to your photos.');
    } catch {
      Alert.alert('Download failed', 'Could not save the image. Please try again.');
    } finally {
      if (localUri) {
        await FileSystem.deleteAsync(localUri, { idempotent: true }).catch(() => {});
      }
      setDownloading(false);
    }
  }

  async function handleRegenerate() {
    if (!designId) return;
    setRegenerating(true);
    try {
      const res = await regenerateNailDesign(designId, selectedIndex);
      setDesigns(prev => prev.map((d, i) =>
        i === selectedIndex ? { ...d, imageUrl: res.data.imageUrl } : d
      ));
    } catch (err) {
      Alert.alert('Regenerate failed', err instanceof ApiError ? err.message : 'Please try again.');
    } finally {
      setRegenerating(false);
    }
  }

  async function handleCustomize(custom: NailCustomization) {
    if (!designId) return;
    setCustomizing(true);
    try {
      const res = await customizeNailDesign(designId, selectedIndex, custom);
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

  async function handleRate(ratingType: 'like' | 'dislike') {
    if (!designId) return;
    const url = designs[selectedIndex]?.imageUrl;
    if (!url) return;
    setRatings(prev => ({ ...prev, [url]: ratingType }));
    try {
      await rateDesign({ designId, designType: 'nails', imageUrl: url, ratingType });
    } catch {
      setRatings(prev => {
        const { [url]: _removed, ...rest } = prev;
        return rest;
      });
    }
  }

  const accent = featureAccent.nails.primary;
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
        <Text variant="label" color="peacock">your nail design</Text>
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
          {designId ? <Button label="Retry" variant="secondary" onPress={() => load(designId)} /> : null}
        </View>
      ) : null}

      {!loading && hero && (
        <>
          <View style={s.cardList}>
            <HeroDesignCard design={hero} regenerating={regenerating} />

            <View style={s.actionRow}>
              <Pressable
                onPress={handleDownload}
                style={({ pressed }) => [s.actionBtn, pressed && s.actionBtnPressed]}
                disabled={regenerating || customizing || downloading}
              >
                {downloading
                  ? <ActivityIndicator size="small" color={accent} />
                  : <Download size={18} color={accent} />}
                <Text variant="bodySmallMedium" color="peacock">Download</Text>
              </Pressable>
              <Pressable
                onPress={handleRegenerate}
                style={({ pressed }) => [s.actionBtn, pressed && s.actionBtnPressed]}
                disabled={regenerating || customizing}
              >
                {regenerating
                  ? <ActivityIndicator size="small" color={accent} />
                  : <RefreshCw size={18} color={accent} />}
                <Text variant="bodySmallMedium" color="peacock">Regenerate</Text>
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
              {products.length > 0 ? (
                <Pressable
                  onPress={() => router.push({ pathname: '/nails-products', params: { designId: designId ?? '' } })}
                  style={({ pressed }) => [s.linkBtn, pressed && s.actionBtnPressed]}
                >
                  <ShoppingBag size={16} color={accent} />
                  <Text variant="bodySmallMedium" color="peacock">Shop products ({products.length})</Text>
                </Pressable>
              ) : null}
              {salons.length > 0 ? (
                <Pressable
                  onPress={() => router.push({ pathname: '/nails-salons', params: { designId: designId ?? '' } })}
                  style={({ pressed }) => [s.linkBtn, pressed && s.actionBtnPressed]}
                >
                  <Store size={16} color={accent} />
                  <Text variant="bodySmallMedium" color="peacock">Find salons ({salons.length})</Text>
                </Pressable>
              ) : null}
            </View>

            {skinAnalysis && skinAnalysis.skinTone ? (
              <SkinAnalysisCard analysis={skinAnalysis} />
            ) : null}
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
                    <OtherDesignThumb key={i} design={d} onPress={() => setSelectedIndex(i)} />
                  )
                )}
              </ScrollView>
            </View>
          )}
        </>
      )}

      <View style={s.bottomPad} />

      <CustomizerModal
        visible={showCustomizer}
        onClose={() => setShowCustomizer(false)}
        onApply={handleCustomize}
        applying={customizing}
      />
    </Screen>
  );
}

function HeroDesignCard({ design, regenerating }: { design: NailSuggestedDesign; regenerating: boolean }) {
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
                style={{ width: cardImageWidth, aspectRatio: 1, backgroundColor: colors.warmBeige }}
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
          {design.difficultyLevel ? (
            <Chip label={design.difficultyLevel} selected={false} onPress={() => {}} feature="nails" size="small" />
          ) : null}
          {design.bestFor ? (
            <Chip label={design.bestFor} selected={false} onPress={() => {}} feature="nails" size="small" />
          ) : null}
        </View>

        {design.colorPalette && design.colorPalette.length > 0 ? (
          <View style={s.swatches}>
            {design.colorPalette.slice(0, 6).map((c, i) => (
              <View key={i} style={[s.swatch, { backgroundColor: c }]} />
            ))}
          </View>
        ) : null}

        {design.techniques && design.techniques.length > 0 ? (
          <Text variant="caption" color="softUmber">
            Techniques: {design.techniques.slice(0, 4).join(', ')}
          </Text>
        ) : null}
      </View>
    </Card>
  );
}

function SkinAnalysisCard({ analysis }: { analysis: NailSkinAnalysis }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <Card variant="default" padded>
      <Pressable onPress={() => setExpanded(e => !e)} style={s.expanderHeader}>
        <Heading level={3}>Skin & hand notes</Heading>
        {expanded ? <ChevronUp size={18} color={colors.textSecondary} /> : <ChevronDown size={18} color={colors.textSecondary} />}
      </Pressable>
      {expanded && (
        <View style={s.skinBody}>
          {analysis.skinTone ? <Text variant="bodySmall" color="textSecondary">Skin tone: <Text variant="bodySmallMedium">{analysis.skinTone}</Text></Text> : null}
          {analysis.undertones ? <Text variant="bodySmall" color="textSecondary">Undertones: <Text variant="bodySmallMedium">{analysis.undertones}</Text></Text> : null}

          {analysis.recommendedColors && analysis.recommendedColors.length > 0 ? (
            <View style={s.skinSection}>
              <Text variant="caption" color="softUmber">Colors that work for you</Text>
              <View style={s.swatches}>
                {analysis.recommendedColors.slice(0, 8).map((c, i) => (
                  <View key={i} style={[s.swatch, { backgroundColor: c }]} />
                ))}
              </View>
            </View>
          ) : null}

          {analysis.colorsToAvoid && analysis.colorsToAvoid.length > 0 ? (
            <View style={s.skinSection}>
              <Text variant="caption" color="softUmber">Colors to avoid</Text>
              <View style={s.swatches}>
                {analysis.colorsToAvoid.slice(0, 8).map((c, i) => (
                  <View key={i} style={[s.swatch, { backgroundColor: c }]} />
                ))}
              </View>
            </View>
          ) : null}

          {analysis.skinCareTips && analysis.skinCareTips.length > 0 ? (
            <View style={s.skinSection}>
              <Text variant="caption" color="softUmber">Care tips</Text>
              {analysis.skinCareTips.map((tip, i) => (
                <Text key={i} variant="bodySmall" color="textSecondary">• {tip}</Text>
              ))}
            </View>
          ) : null}
        </View>
      )}
    </Card>
  );
}

function OtherDesignThumb({ design, onPress }: { design: NailSuggestedDesign; onPress: () => void }) {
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
  onClose,
  onApply,
  applying,
}: {
  visible: boolean;
  onClose: () => void;
  onApply: (c: NailCustomization) => void;
  applying: boolean;
}) {
  const [shape, setShape] = useState<string>('almond');
  const [length, setLength] = useState<string>('medium');
  const [finish, setFinish] = useState<string>('glossy');
  const [styles, setStyles] = useState<string[]>(['classic']);
  const [customText, setCustomText] = useState('');

  useEffect(() => {
    if (visible) {
      setShape('almond');
      setLength('medium');
      setFinish('glossy');
      setStyles(['classic']);
      setCustomText('');
    }
  }, [visible]);

  function toggleStyle(value: string) {
    setStyles(prev => (prev.includes(value) ? prev.filter(s => s !== value) : [...prev, value]));
  }

  function handleApplyPress() {
    onApply({ shape, length, finish, styles, customText: customText.trim(), zones: {} });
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
            Tweak shape, length, finish, and style — or describe specific changes. We'll edit the existing design rather than start over.
          </Text>

          <ModalSection label="Shape">
            <View style={s.chipsWrap}>
              {SHAPE_OPTIONS.map(opt => (
                <Chip key={opt.value} label={opt.label} selected={shape === opt.value}
                  onPress={() => setShape(opt.value)} feature="nails" size="small" />
              ))}
            </View>
          </ModalSection>

          <ModalSection label="Length">
            <View style={s.chipsWrap}>
              {LENGTH_OPTIONS.map(opt => (
                <Chip key={opt.value} label={opt.label} selected={length === opt.value}
                  onPress={() => setLength(opt.value)} feature="nails" size="small" />
              ))}
            </View>
          </ModalSection>

          <ModalSection label="Finish">
            <View style={s.chipsWrap}>
              {FINISH_OPTIONS.map(opt => (
                <Chip key={opt.value} label={opt.label} selected={finish === opt.value}
                  onPress={() => setFinish(opt.value)} feature="nails" size="small" />
              ))}
            </View>
          </ModalSection>

          <ModalSection label="Style">
            <View style={s.chipsWrap}>
              {STYLE_OPTIONS.map(opt => (
                <Chip key={opt.value} label={opt.label} selected={styles.includes(opt.value)}
                  onPress={() => toggleStyle(opt.value)} feature="nails" size="small" />
              ))}
            </View>
          </ModalSection>

          <ModalSection label="Custom instructions">
            <TextInput
              value={customText}
              onChangeText={setCustomText}
              multiline
              numberOfLines={4}
              placeholder="e.g. add a rose gold accent on ring fingers, soften the french tip"
              placeholderTextColor={colors.textMuted}
              style={s.textArea}
            />
          </ModalSection>
        </ScrollView>

        <View style={s.modalFooter}>
          <Button
            label={applying ? 'Editing design…' : 'Apply changes'}
            onPress={handleApplyPress}
            feature="nails"
            loading={applying}
            disabled={applying}
          />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function ModalSection({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={s.modalSection}>
      <Text variant="label" color="softUmber">{label}</Text>
      {children}
    </View>
  );
}

const s = StyleSheet.create({
  header: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
    gap: spacing.xs,
  },
  loadingBox: { paddingVertical: spacing.xxxl, alignItems: 'center' },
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
  imagePlaceholder: { backgroundColor: colors.warmBeige },
  cardBody: {
    padding: spacing.md,
    gap: spacing.sm,
  },
  tags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  swatches: {
    flexDirection: 'row',
    gap: spacing.xs,
    flexWrap: 'wrap',
  },
  swatch: {
    width: 28,
    height: 28,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.borderSoft,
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
    borderColor: featureAccent.nails.primary,
    backgroundColor: colors.surface,
  },
  actionBtnPrimary: {
    backgroundColor: featureAccent.nails.primary,
    borderColor: featureAccent.nails.primary,
  },
  actionBtnPressed: { opacity: 0.85 },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xs,
    paddingTop: spacing.xs,
  },
  ratingBtns: { flexDirection: 'row', gap: spacing.sm },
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
    backgroundColor: colors.peacockSoft + '40',
  },
  expanderHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  skinBody: {
    gap: spacing.sm,
    paddingTop: spacing.sm,
  },
  skinSection: {
    gap: spacing.xs,
    paddingTop: spacing.xs,
  },
  othersBlock: {
    marginTop: spacing.lg,
    gap: spacing.sm,
  },
  othersHeader: { paddingHorizontal: spacing.lg },
  othersScroll: {
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
  },
  thumb: { width: 140, gap: spacing.xs },
  thumbImage: {
    width: 140,
    height: 140,
    borderRadius: radius.lg,
    backgroundColor: colors.warmBeige,
  },
  thumbLabel: { paddingHorizontal: spacing.xs },
  bottomPad: { height: spacing.xl },

  modalRoot: { flex: 1, backgroundColor: colors.background },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  modalClose: { width: 32, alignItems: 'flex-start' },
  modalHeaderSpacer: { width: 32 },
  modalScroll: { flex: 1 },
  modalScrollContent: {
    padding: spacing.lg,
    gap: spacing.lg,
  },
  modalSection: { gap: spacing.sm },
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
