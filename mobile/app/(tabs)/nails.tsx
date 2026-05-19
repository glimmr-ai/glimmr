import React, { useCallback, useState } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Check, MapPin, Menu } from 'lucide-react-native';
import Screen from '@/components/ui/Screen';
import TopBar from '@/components/ui/TopBar';
import Heading from '@/components/ui/Heading';
import Text from '@/components/ui/Text';
import Button from '@/components/ui/Button';
import Chip from '@/components/ui/Chip';
import Input from '@/components/ui/Input';
import PhotoUploadArea from '@/components/ui/PhotoUploadArea';
import AuthGate from '@/components/ui/AuthGate';
import ProfileAvatarButton from '@/components/ui/ProfileAvatarButton';
import HamburgerMenu from '@/components/ui/HamburgerMenu';
import { analyzeNails, ApiError, getMyNailDesigns, NailDesignListItem } from '@/lib/api';
import { colors, featureAccent, radius, spacing } from '@/lib/theme';

const SHAPES = ['Square', 'Round', 'Oval', 'Almond', 'Stiletto', 'Coffin'] as const;
const LENGTHS = ['Short', 'Medium', 'Long'] as const;
type Shape = typeof SHAPES[number];
type Length = typeof LENGTHS[number];

export default function NailsScreen() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [description, setDescription] = useState('');
  const [photoUri, setPhotoUri] = useState<string | undefined>();
  const [shape, setShape] = useState<Shape | null>(null);
  const [length, setLength] = useState<Length | null>(null);
  const [loading, setLoading] = useState(false);
  const [recentDesigns, setRecentDesigns] = useState<NailDesignListItem[]>([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [zip, setZip] = useState('');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);

  useFocusEffect(
    useCallback(() => {
      AsyncStorage.getItem('glimmr_token').then(token => {
        const loggedIn = !!token;
        setIsLoggedIn(loggedIn);
        if (loggedIn) {
          getMyNailDesigns()
            .then(res => setRecentDesigns(res.data.designs ?? []))
            .catch(() => {});
        }
      });
    }, [])
  );

  async function handleUseLocation() {
    setLocating(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          'Location permission needed',
          'Enable location access to find salons near you, or enter a ZIP code instead.'
        );
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
    } catch {
      Alert.alert('Could not get location', 'Please try again or enter a ZIP code instead.');
    } finally {
      setLocating(false);
    }
  }

  async function resolveLocation(): Promise<
    { lat: number; lng: number; radius: number; zipCode?: string } | undefined
  > {
    if (coords) {
      return { lat: coords.lat, lng: coords.lng, radius: 25, zipCode: zip.trim() || undefined };
    }
    const z = zip.trim();
    if (z) {
      try {
        const results = await Location.geocodeAsync(z);
        if (results.length > 0) {
          return { lat: results[0].latitude, lng: results[0].longitude, radius: 25, zipCode: z };
        }
      } catch {
        // Couldn't geocode the ZIP — proceed without salon recommendations.
      }
    }
    return undefined;
  }

  async function handleAnalyze() {
    if (!description.trim()) return;
    setLoading(true);
    try {
      const userLocation = await resolveLocation();
      const res = await analyzeNails(description, photoUri, {
        shape: shape ?? undefined,
        length: length ?? undefined,
        userLocation,
      });
      const designId = res.data?.designId;
      if (!designId) {
        Alert.alert('Something went wrong', 'No design was returned. Please try again.');
        return;
      }
      router.push({ pathname: '/nails-results', params: { designId } });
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

  const accent = featureAccent.nails.primary;

  if (!isLoggedIn) {
    return (
      <Screen padded={false}>
        <TopBar variant="wordmark" leftAction={{ icon: Menu, onPress: () => setMenuOpen(true) }} rightAction={<ProfileAvatarButton />} />
        <AuthGate feature="nail art" accent={accent} />
        <HamburgerMenu visible={menuOpen} onClose={() => setMenuOpen(false)} />
      </Screen>
    );
  }

  return (
    <Screen scroll padded={false}>
      <TopBar variant="wordmark" leftAction={{ icon: Menu, onPress: () => setMenuOpen(true) }} rightAction={<ProfileAvatarButton />} />

      <View style={s.section}>
        <Heading level={1}>Nail art</Heading>
        <Text variant="body" color="textSecondary">
          Describe your ideal nails and we'll generate designs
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
                onPress={() => router.push({ pathname: '/nails-results', params: { designId: d._id } })}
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
          placeholder="e.g. pastel ombre with gold foil accents"
          value={description}
          onChangeText={setDescription}
          multiline
        />
      </View>

      <View style={s.section}>
        <PhotoUploadArea
          feature="nails"
          onPhotoSelected={setPhotoUri}
          selectedUri={photoUri}
          helperText="Upload your hand for a realistic preview"
        />
      </View>

      <View style={s.section}>
        <Text variant="label" color="softUmber">Shape</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
          {SHAPES.map(sh => (
            <Chip key={sh} label={sh} selected={shape === sh}
              onPress={() => setShape(prev => prev === sh ? null : sh)} feature="nails" />
          ))}
        </ScrollView>
      </View>

      <View style={s.section}>
        <Text variant="label" color="softUmber">Length</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
          {LENGTHS.map(l => (
            <Chip key={l} label={l} selected={length === l}
              onPress={() => setLength(prev => prev === l ? null : l)} feature="nails" />
          ))}
        </ScrollView>
      </View>

      <View style={s.section}>
        <Text variant="label" color="softUmber">Find nearby salons (optional)</Text>
        <Text variant="bodySmall" color="textSecondary">
          Share your location or enter a ZIP code and we'll suggest nail salons near you.
        </Text>
        {coords ? (
          <View style={s.locationConfirm}>
            <Check size={16} color={colors.success} />
            <Text variant="bodySmall" color="textSecondary">Using your current location</Text>
            <Pressable hitSlop={6} onPress={() => setCoords(null)}>
              <Text variant="bodySmallMedium" color="peacock">Clear</Text>
            </Pressable>
          </View>
        ) : (
          <Pressable
            onPress={handleUseLocation}
            disabled={locating}
            style={({ pressed }) => [s.locationBtn, pressed && { opacity: 0.85 }]}
          >
            <MapPin size={18} color={accent} />
            <Text variant="bodySmallMedium" color="peacock">
              {locating ? 'Getting location…' : 'Use my current location'}
            </Text>
          </Pressable>
        )}
        <Input
          label="ZIP code"
          placeholder="e.g. 94103"
          value={zip}
          onChangeText={setZip}
          keyboardType="numeric"
          optional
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
  locationBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    alignSelf: 'flex-start',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: featureAccent.nails.primary,
    backgroundColor: colors.surface,
  },
  locationConfirm: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  bottomPad: {
    height: spacing.xl,
  },
});
