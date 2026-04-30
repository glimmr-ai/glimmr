import React, { useCallback, useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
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
import AuthGate from '@/components/ui/AuthGate';
import { analyzeHenna, ApiError } from '@/lib/api';
import { colors, featureAccent, spacing } from '@/lib/theme';

const OCCASIONS = ['Wedding', 'Festival', 'Eid', 'Diwali', 'Casual', 'Other'] as const;
const COVERAGE = ['Light', 'Medium', 'Full'] as const;
type Occasion = typeof OCCASIONS[number];
type Coverage = typeof COVERAGE[number];

export default function HennaScreen() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [description, setDescription] = useState('');
  const [photoUri, setPhotoUri] = useState<string | undefined>();
  const [occasion, setOccasion] = useState<Occasion | null>(null);
  const [coverage, setCoverage] = useState<Coverage | null>(null);
  const [loading, setLoading] = useState(false);

  useFocusEffect(
    useCallback(() => {
      AsyncStorage.getItem('glimmr_token').then(token => setIsLoggedIn(!!token));
    }, [])
  );

  async function handleAnalyze() {
    if (!description.trim()) return;
    setLoading(true);
    try {
      await analyzeHenna(description, photoUri, {
        coverage: coverage ?? undefined,
        occasion: occasion ?? undefined,
      });
      Alert.alert('Designs generated!', 'Your henna designs are ready.');
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setIsLoggedIn(false);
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
        <TopBar variant="wordmark" leftAction={{ icon: Menu, onPress: () => {} }} />
        <AuthGate feature="henna" accent={accent} />
      </Screen>
    );
  }

  return (
    <Screen scroll padded={false}>
      <TopBar variant="wordmark" leftAction={{ icon: Menu, onPress: () => {} }} />

      <View style={s.section}>
        <Heading level={1}>Henna designs</Heading>
        <Text variant="body" color="textSecondary">
          Describe what you're looking for and we'll generate designs
        </Text>
      </View>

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
          helperText="Upload your hand or arm for placement reference"
        />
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
            <Chip key={c} label={c} selected={coverage === c}
              onPress={() => setCoverage(prev => prev === c ? null : c)} feature="henna" />
          ))}
        </ScrollView>
      </View>

      <View style={s.section}>
        <Button
          label={loading ? 'Generating…' : 'Generate designs'}
          onPress={handleAnalyze}
          disabled={!description.trim() || loading}
        />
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
  chips: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  bottomPad: {
    height: spacing.xl,
  },
});
