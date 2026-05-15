import React, { useCallback, useState } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Check, MapPin, Menu } from 'lucide-react-native';
import * as Location from 'expo-location';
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
import { analyzeNails, ApiError, getMyNailDesigns, NailDesignListItem, NailUserLocation } from '@/lib/api';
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
  const [gpsCoords, setGpsCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [cityInput, setCityInput] = useState('');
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
          'Allow location access to find salons near you, or enter a city or ZIP below.'
        );
        return;
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setGpsCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
    } catch {
      Alert.alert(
        'Could not get location',
        'Please try again, or enter a city or ZIP below.'
      );
    } finally {
      setLocating(false);
    }
  }

  function buildUserLocation(): NailUserLocation | undefined {
    if (gpsCoords) {
      return { lat: gpsCoords.lat, lng: gpsCoords.lng, radius: 25 };
    }
    const loc = cityInput.trim();
    if (!loc) return undefined;
    return /^\d{3,10}$/.test(loc)
      ? { zipCode: loc, radius: 25 }
      : { city: loc, radius: 25 };
  }

  async function handleAnalyze() {
    if (!description.trim()) return;
    setLoading(true);
    try {
      const res = await analyzeNails(description, photoUri, {
        shape: shape ?? undefined,
        length: length ?? undefined,
        userLocation: buildUserLocation(),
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
        <Text variant="label" color="softUmber">Find nearby salons</Text>
        <Text variant="bodySmall" color="textSecondary">
          Share your location and we'll suggest nail salons near you.
        </Text>
        {gpsCoords ? (
          <View style={s.locationRow}>
            <Check size={16} color={colors.success} />
            <View style={s.locationRowText}>
              <Text variant="bodySmallMedium" color="textPrimary">
                Using your current location
              </Text>
            </View>
            <Pressable onPress={() => setGpsCoords(null)} hitSlop={8}>
              <Text variant="bodySmallMedium" color="peacock">Remove</Text>
            </Pressable>
          </View>
        ) : (
          <Button
            label="Use my location"
            onPress={handleUseLocation}
            variant="secondary"
            feature="nails"
            size="medium"
            loading={locating}
            iconLeft={MapPin}
          />
        )}
        <Input
          label="Or enter a city or ZIP"
          placeholder="e.g. Austin, TX or 78701"
          value={cityInput}
          onChangeText={setCityInput}
          optional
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
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    backgroundColor: colors.surface,
  },
  locationRowText: {
    flex: 1,
  },
  bottomPad: {
    height: spacing.xl,
  },
});
