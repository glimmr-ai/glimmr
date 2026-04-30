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
import { analyzeNails, ApiError } from '@/lib/api';
import { featureAccent, spacing } from '@/lib/theme';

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

  useFocusEffect(
    useCallback(() => {
      AsyncStorage.getItem('glimmr_token').then(token => setIsLoggedIn(!!token));
    }, [])
  );

  async function handleAnalyze() {
    if (!description.trim()) return;
    setLoading(true);
    try {
      await analyzeNails(description, photoUri, {
        shape: shape ?? undefined,
        length: length ?? undefined,
      });
      Alert.alert('Designs generated!', 'Your nail designs are ready.');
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

  const accent = featureAccent.nails.primary;

  if (!isLoggedIn) {
    return (
      <Screen padded={false}>
        <TopBar variant="wordmark" leftAction={{ icon: Menu, onPress: () => {} }} />
        <AuthGate feature="nail art" accent={accent} />
      </Screen>
    );
  }

  return (
    <Screen scroll padded={false}>
      <TopBar variant="wordmark" leftAction={{ icon: Menu, onPress: () => {} }} />

      <View style={s.section}>
        <Heading level={1}>Nail art</Heading>
        <Text variant="body" color="textSecondary">
          Describe your ideal nails and we'll generate designs
        </Text>
      </View>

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
