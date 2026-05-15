import React, { useCallback, useState } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Menu } from 'lucide-react-native';
import Screen from '@/components/ui/Screen';
import TopBar from '@/components/ui/TopBar';
import Heading from '@/components/ui/Heading';
import Text from '@/components/ui/Text';
import Button from '@/components/ui/Button';
import Chip from '@/components/ui/Chip';
import Input from '@/components/ui/Input';
import PhotoUploadArea from '@/components/ui/PhotoUploadArea';
import MultiPhotoUploadArea from '@/components/ui/MultiPhotoUploadArea';
import AuthGate from '@/components/ui/AuthGate';
import ProfileAvatarButton from '@/components/ui/ProfileAvatarButton';
import HamburgerMenu from '@/components/ui/HamburgerMenu';
import { analyzeHenna, ApiError, getMyHennaDesigns, HennaDesignListItem } from '@/lib/api';
import { colors, featureAccent, radius, spacing } from '@/lib/theme';

const OCCASIONS = ['Wedding', 'Festival', 'Eid', 'Diwali', 'Casual', 'Other'] as const;
// Values must match the backend coverage enum (backend/routes/henna.js DENSITY_DESC).
// Labels mirror the customizer's density chips for cross-screen consistency.
const COVERAGE = [
  { value: 'minimal', label: 'Minimal' },
  { value: 'moderate', label: 'Moderate' },
  { value: 'dense', label: 'Dense' },
  { value: 'bridal_full', label: 'Bridal full' },
] as const;

const BODY_PARTS: ReadonlyArray<{
  value: string;
  label: string;
  details: ReadonlyArray<{ value: string; label: string }>;
}> = [
  {
    value: 'hands',
    label: 'Hands',
    details: [
      { value: 'palm', label: 'Palm' },
      { value: 'back_of_hand', label: 'Back of hand' },
      { value: 'fingers_only', label: 'Fingers' },
      { value: 'half_hand', label: 'Half hand' },
      { value: 'full_hand', label: 'Full hand' },
    ],
  },
  {
    value: 'arms',
    label: 'Arms',
    details: [
      { value: 'wrist_cuff', label: 'Wrist cuff' },
      { value: 'inner_forearm', label: 'Inner forearm' },
      { value: 'outer_forearm', label: 'Outer forearm' },
      { value: 'full_forearm', label: 'Full forearm' },
      { value: 'up_to_elbow', label: 'Up to elbow' },
      { value: 'up_to_shoulder', label: 'Up to shoulder' },
      { value: 'up_to_blouse_line', label: 'Full sleeve' },
    ],
  },
  {
    value: 'feet',
    label: 'Feet',
    details: [
      { value: 'toes_only', label: 'Toes' },
      { value: 'top_of_foot', label: 'Top of foot' },
      { value: 'sole', label: 'Sole' },
      { value: 'ankle_band', label: 'Ankle band' },
      { value: 'full_foot', label: 'Full foot' },
    ],
  },
  {
    value: 'legs',
    label: 'Legs',
    details: [
      { value: 'ankle_to_mid_calf', label: 'Ankle to mid-calf' },
      { value: 'up_to_knee', label: 'Up to knee' },
      { value: 'front_shin', label: 'Front shin' },
      { value: 'back_calf', label: 'Back calf' },
      { value: 'full_lower_leg', label: 'Full lower leg' },
    ],
  },
  {
    value: 'back',
    label: 'Back',
    details: [
      { value: 'upper_back', label: 'Upper back' },
      { value: 'lower_back', label: 'Lower back' },
      { value: 'full_back', label: 'Full back' },
    ],
  },
  { value: 'other', label: 'Other', details: [] },
];

const DESIGN_STYLES = [
  'Traditional Indian/Pakistani',
  'Arabic/Gulf',
  'Moroccan',
  'Indo-Arabic Fusion',
  'Modern/Contemporary',
  'Minimalist',
  'Bridal',
] as const;

const COMPLEXITY_LEVELS = [
  { value: 'simple', label: 'Simple' },
  { value: 'medium', label: 'Medium' },
  { value: 'intricate', label: 'Intricate' },
  { value: 'full_coverage', label: 'Full coverage' },
] as const;

const PATTERNS = [
  'Floral',
  'Paisley',
  'Geometric',
  'Mandala',
  'Arabic vines',
  'Peacock motifs',
  'Traditional motifs',
  'Modern abstract',
] as const;

type Occasion = typeof OCCASIONS[number];
type Coverage = typeof COVERAGE[number]['value'];

export default function HennaScreen() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [description, setDescription] = useState('');
  const [photoUri, setPhotoUri] = useState<string | undefined>();
  const [occasion, setOccasion] = useState<Occasion | null>(null);
  const [coverage, setCoverage] = useState<Coverage | null>(null);
  const [bodyParts, setBodyParts] = useState<string[]>([]);
  const [bodyPartDetails, setBodyPartDetails] = useState<{ [key: string]: string[] }>({});
  const [designStyles, setDesignStyles] = useState<string[]>([]);
  const [complexity, setComplexity] = useState<string | null>(null);
  const [patterns, setPatterns] = useState<string[]>([]);
  const [customCoverage, setCustomCoverage] = useState('');
  const [otherBodyPartDescription, setOtherBodyPartDescription] = useState('');
  const [city, setCity] = useState('');
  const [inspirationPhotos, setInspirationPhotos] = useState<string[]>([]);
  const [outfitPhotos, setOutfitPhotos] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [recentDesigns, setRecentDesigns] = useState<HennaDesignListItem[]>([]);
  const [menuOpen, setMenuOpen] = useState(false);

  useFocusEffect(
    useCallback(() => {
      AsyncStorage.getItem('glimmr_token').then(token => {
        const loggedIn = !!token;
        setIsLoggedIn(loggedIn);
        if (loggedIn) {
          getMyHennaDesigns()
            .then(res => setRecentDesigns(res.data.designs ?? []))
            .catch(() => {});
        }
      });
    }, [])
  );

  function toggleInArray<T>(arr: T[], value: T): T[] {
    return arr.includes(value) ? arr.filter(v => v !== value) : [...arr, value];
  }

  function toggleBodyPart(value: string) {
    setBodyParts(prev => {
      const next = toggleInArray(prev, value);
      if (!next.includes(value)) {
        setBodyPartDetails(d => {
          const { [value]: _, ...rest } = d;
          return rest;
        });
      }
      return next;
    });
  }

  function toggleBodyPartDetail(part: string, detail: string) {
    setBodyPartDetails(prev => ({
      ...prev,
      [part]: toggleInArray(prev[part] ?? [], detail),
    }));
  }

  async function handleAnalyze() {
    if (!description.trim()) return;
    setLoading(true);
    try {
      const cleanedDetails: { [key: string]: string[] } = {};
      Object.entries(bodyPartDetails).forEach(([k, v]) => {
        if (v && v.length > 0 && bodyParts.includes(k)) cleanedDetails[k] = v;
      });

      const trimmedCity = city.trim();
      const res = await analyzeHenna(description, photoUri, {
        coverage: coverage ?? undefined,
        customCoverage: customCoverage.trim() || undefined,
        occasion: occasion ?? undefined,
        bodyParts: bodyParts.length > 0 ? bodyParts : undefined,
        bodyPartDetails: Object.keys(cleanedDetails).length > 0 ? cleanedDetails : undefined,
        otherBodyPartDescription:
          bodyParts.includes('other') && otherBodyPartDescription.trim()
            ? otherBodyPartDescription.trim()
            : undefined,
        designStyle: designStyles.length > 0 ? [...designStyles] : undefined,
        complexity: complexity ?? undefined,
        patterns: patterns.length > 0 ? [...patterns] : undefined,
        inspirationPhotos: inspirationPhotos.length > 0 ? inspirationPhotos : undefined,
        outfitPhotos: outfitPhotos.length > 0 ? outfitPhotos : undefined,
        userLocation: trimmedCity ? { city: trimmedCity, radius: 25 } : undefined,
      });

      const designId = res.data?.designId;
      if (!designId) {
        Alert.alert('Something went wrong', 'No design was returned. Please try again.');
        return;
      }
      router.push({ pathname: '/henna-results', params: { designId } });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setIsLoggedIn(false);
      } else if (err instanceof ApiError && err.status === 429) {
        Alert.alert('Too many requests', err.message || 'Please wait a few minutes and try again.');
      } else {
        Alert.alert('Something went wrong', 'Could not generate designs. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  }

  const accent = featureAccent.henna.primary;

  if (!isLoggedIn) {
    return (
      <Screen padded={false}>
        <TopBar variant="wordmark" leftAction={{ icon: Menu, onPress: () => setMenuOpen(true) }} rightAction={<ProfileAvatarButton />} />
        <AuthGate feature="henna" accent={accent} />
        <HamburgerMenu visible={menuOpen} onClose={() => setMenuOpen(false)} />
      </Screen>
    );
  }

  return (
    <Screen scroll padded={false}>
      <TopBar variant="wordmark" leftAction={{ icon: Menu, onPress: () => setMenuOpen(true) }} rightAction={<ProfileAvatarButton />} />

      <View style={s.section}>
        <Heading level={1}>Henna designs</Heading>
        <Text variant="body" color="textSecondary">
          Describe what you're looking for and we'll generate designs
        </Text>
      </View>

      {recentDesigns.length > 0 && (
        <View style={s.section}>
          <Text variant="label" color="softUmber">Your designs</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={s.recentScroll}
          >
            {recentDesigns.map(d => (
              <Pressable
                key={d._id}
                onPress={() => router.push({ pathname: '/henna-results', params: { designId: d._id } })}
                style={({ pressed }) => [s.recentThumb, pressed && { opacity: 0.85 }]}
              >
                {d.primaryImage ? (
                  <Image source={{ uri: d.primaryImage }} style={s.recentImage} resizeMode="cover" />
                ) : (
                  <View style={[s.recentImage, { backgroundColor: colors.warmBeige }]} />
                )}
                <Text variant="caption" numberOfLines={2}>{d.title}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      )}

      <View style={s.section}>
        <Input
          label="Describe your design"
          placeholder="e.g. floral bridal design with peacock motif"
          value={description}
          onChangeText={setDescription}
          multiline
        />
      </View>

      <View style={s.section}>
        <PhotoUploadArea
          feature="henna"
          onPhotoSelected={setPhotoUri}
          selectedUri={photoUri}
          helperText="Add a photo of your hand/arm — we'll predict your henna stain colour from your skin tone"
        />
      </View>

      <View style={s.section}>
        <MultiPhotoUploadArea
          label="Inspiration photos"
          photos={inspirationPhotos}
          onChange={setInspirationPhotos}
          maxPhotos={5}
          feature="henna"
          helperText="Add designs you love"
        />
      </View>

      <View style={s.section}>
        <MultiPhotoUploadArea
          label="Outfit photos"
          photos={outfitPhotos}
          onChange={setOutfitPhotos}
          maxPhotos={3}
          feature="henna"
          helperText="Match designs to your outfit"
        />
      </View>

      <View style={s.section}>
        <Text variant="label" color="softUmber">Where do you want henna?</Text>
        <View style={s.chipsWrap}>
          {BODY_PARTS.map(p => (
            <Chip
              key={p.value}
              label={p.label}
              selected={bodyParts.includes(p.value)}
              onPress={() => toggleBodyPart(p.value)}
              feature="henna"
            />
          ))}
        </View>

        {bodyParts.map(partValue => {
          const part = BODY_PARTS.find(p => p.value === partValue);
          if (!part || part.details.length === 0) return null;
          const selected = bodyPartDetails[partValue] ?? [];
          return (
            <View key={partValue} style={s.detailsBlock}>
              <Text variant="caption" color="softUmber">{part.label} — pick areas</Text>
              <View style={s.chipsWrap}>
                {part.details.map(d => (
                  <Chip
                    key={d.value}
                    label={d.label}
                    selected={selected.includes(d.value)}
                    onPress={() => toggleBodyPartDetail(partValue, d.value)}
                    feature="henna"
                    size="small"
                  />
                ))}
              </View>
            </View>
          );
        })}

        {bodyParts.includes('other') && (
          <View style={s.detailsBlock}>
            <Input
              label="Describe where you want henna"
              placeholder="e.g. shoulder, neck, belly, thigh"
              value={otherBodyPartDescription}
              onChangeText={setOtherBodyPartDescription}
              multiline
            />
          </View>
        )}
      </View>

      <View style={s.section}>
        <Text variant="label" color="softUmber">Design style</Text>
        <View style={s.chipsWrap}>
          {DESIGN_STYLES.map(style => (
            <Chip
              key={style}
              label={style}
              selected={designStyles.includes(style)}
              onPress={() => setDesignStyles(prev => toggleInArray(prev, style))}
              feature="henna"
              size="small"
            />
          ))}
        </View>
      </View>

      <View style={s.section}>
        <Text variant="label" color="softUmber">Complexity</Text>
        <View style={s.chipsWrap}>
          {COMPLEXITY_LEVELS.map(c => (
            <Chip
              key={c.value}
              label={c.label}
              selected={complexity === c.value}
              onPress={() => setComplexity(prev => prev === c.value ? null : c.value)}
              feature="henna"
              size="small"
            />
          ))}
        </View>
      </View>

      <View style={s.section}>
        <Text variant="label" color="softUmber">Patterns</Text>
        <View style={s.chipsWrap}>
          {PATTERNS.map(p => (
            <Chip
              key={p}
              label={p}
              selected={patterns.includes(p)}
              onPress={() => setPatterns(prev => toggleInArray(prev, p))}
              feature="henna"
              size="small"
            />
          ))}
        </View>
      </View>

      <View style={s.section}>
        <Text variant="label" color="softUmber">Occasion</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
          {OCCASIONS.map(o => (
            <Chip key={o} label={o} selected={occasion === o}
              onPress={() => setOccasion(prev => prev === o ? null : o)} feature="henna" />
          ))}
        </ScrollView>
      </View>

      <View style={s.section}>
        <Text variant="label" color="softUmber">Coverage</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
          {COVERAGE.map(c => (
            <Chip key={c.value} label={c.label} selected={coverage === c.value}
              onPress={() => setCoverage(prev => prev === c.value ? null : c.value)} feature="henna" />
          ))}
        </ScrollView>
      </View>

      <View style={s.section}>
        <Input
          label="Custom coverage (optional)"
          placeholder="e.g. dense on palms but light on the back"
          value={customCoverage}
          onChangeText={setCustomCoverage}
          multiline
        />
      </View>

      <View style={s.section}>
        <Input
          label="Find henna artists near (optional)"
          placeholder="City or zip code"
          value={city}
          onChangeText={setCity}
          autoCapitalize="words"
        />
      </View>

      <View style={s.section}>
        <Button
          label={loading ? 'Generating…' : 'Generate designs'}
          onPress={handleAnalyze}
          disabled={!description.trim() || loading}
        />
      </View>

      <View style={s.bottomPad} />
      <HamburgerMenu visible={menuOpen} onClose={() => setMenuOpen(false)} />
    </Screen>
  );
}

const s = StyleSheet.create({
  section: {
    paddingHorizontal: spacing.lg,
    marginTop: spacing.lg,
    gap: spacing.sm,
  },
  chips: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  detailsBlock: {
    marginTop: spacing.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.amethystSoft + '40',
    borderRadius: 12,
    gap: spacing.xs,
  },
  recentScroll: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingVertical: spacing.xs,
  },
  recentThumb: {
    width: 120,
    gap: spacing.xs,
  },
  recentImage: {
    width: 120,
    height: 120,
    borderRadius: radius.lg,
    backgroundColor: colors.warmBeige,
  },
  bottomPad: {
    height: spacing.xl,
  },
});
