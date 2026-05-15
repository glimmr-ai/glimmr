import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { Menu } from 'lucide-react-native';
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Screen from '@/components/ui/Screen';
import TopBar from '@/components/ui/TopBar';
import Heading from '@/components/ui/Heading';
import Text from '@/components/ui/Text';
import Button from '@/components/ui/Button';
import Chip from '@/components/ui/Chip';
import PhotoUploadArea from '@/components/ui/PhotoUploadArea';
import ProfileAvatarButton from '@/components/ui/ProfileAvatarButton';
import HamburgerMenu from '@/components/ui/HamburgerMenu';
import { analyzeOutfit, ApiError } from '@/lib/api';
import { saveGuestResult } from '@/lib/guestStorage';
import { colors, radius, spacing } from '@/lib/theme';

const OCCASIONS = ['Wedding', 'Festival', 'Casual', 'Work', 'Date Night'] as const;
type Occasion = typeof OCCASIONS[number];

export default function OutfitScreen() {
  const [photoUri, setPhotoUri] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [occasion, setOccasion] = useState<Occasion | null>(null);

  useEffect(() => {
    AsyncStorage.getItem('glimmr_last_occasion').then((v) => {
      if (v && (OCCASIONS as readonly string[]).includes(v)) {
        setOccasion(v as Occasion);
      }
    });
  }, []);

  async function handleAnalyze() {
    if (!photoUri) return;
    setLoading(true);
    try {
      if (occasion) {
        await AsyncStorage.setItem('glimmr_last_occasion', occasion);
      }
      const res = await analyzeOutfit(photoUri, { occasion: occasion ?? undefined });
      const { analysis, sessionId, guest } = res.data;

      if (guest) {
        const saved = await saveGuestResult(analysis);
        await AsyncStorage.setItem('glimmr_pending_result', JSON.stringify({
          analysis,
          guestResultId: saved.id,
          guest: true,
        }));
      } else {
        await AsyncStorage.setItem('glimmr_pending_result', JSON.stringify({
          analysis,
          sessionId,
          guest: false,
        }));
      }

      router.push('/outfit-results');
    } catch (err) {
      if (err instanceof ApiError && err.status === 429) {
        Alert.alert(
          'Too many requests',
          err.message || 'Please wait a few minutes and try again.',
          [{ text: 'OK' }]
        );
      } else {
        Alert.alert('Something went wrong', 'Could not analyze your photo. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen scroll padded={false}>
      <TopBar
        variant="wordmark"
        leftAction={{ icon: Menu, onPress: () => setMenuOpen(true) }}
        rightAction={<ProfileAvatarButton />}
      />

      <HamburgerMenu visible={menuOpen} onClose={() => setMenuOpen(false)} />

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
        <Text variant="label" color="softUmber">Occasion (optional)</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={s.chipRow}
        >
          {OCCASIONS.map((opt) => (
            <Chip
              key={opt}
              label={opt}
              selected={occasion === opt}
              onPress={() => setOccasion(occasion === opt ? null : opt)}
              feature="outfit"
            />
          ))}
        </ScrollView>
      </View>

      <View style={s.section}>
        <Button
          label={loading ? 'Analyzing…' : 'Analyze my look'}
          onPress={handleAnalyze}
          disabled={!photoUri || loading}
        />
        <Text variant="caption" color="textMuted" align="center">
          Free to use — sign in to save your history
        </Text>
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
  chipRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  bottomPad: {
    height: spacing.xl,
  },
});
