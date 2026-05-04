import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  Star, Shuffle, Asterisk, User, Diamond, Zap, Landmark,
  Circle, Menu,
} from 'lucide-react-native';
import { LucideIcon } from 'lucide-react-native';
import Screen from '@/components/ui/Screen';
import TopBar from '@/components/ui/TopBar';
import Card from '@/components/ui/Card';
import Heading from '@/components/ui/Heading';
import Text from '@/components/ui/Text';
import Button from '@/components/ui/Button';
import { updateStylePreferences } from '@/lib/api';
import { colors, featureAccent, radius, spacing } from '@/lib/theme';

const STYLE_OPTIONS: { key: string; label: string; Icon: LucideIcon }[] = [
  { key: 'indian',     label: 'Indian & South Asian', Icon: Star },
  { key: 'fusion',     label: 'Indo-Western Fusion',  Icon: Shuffle },
  { key: 'korean',     label: 'K-Fashion',            Icon: Asterisk },
  { key: 'modest',     label: 'Modest Fashion',       Icon: User },
  { key: 'western',    label: 'Western',              Icon: Diamond },
  { key: 'streetwear', label: 'Streetwear',           Icon: Zap },
  { key: 'african',    label: 'African',              Icon: Landmark },
];

export default function OnboardingScreen() {
  const [selected, setSelected] = useState<string[]>([]);

  useEffect(() => {
    AsyncStorage.getItem('glimmr_culture_pref').then(raw => {
      if (!raw) return;
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setSelected(parsed.filter(v => typeof v === 'string'));
      } catch {
        // ignore malformed value
      }
    });
  }, []);

  function toggle(key: string) {
    setSelected(prev =>
      prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]
    );
  }

  async function syncToServerIfSignedIn(prefs: string[]) {
    const token = await AsyncStorage.getItem('glimmr_token');
    if (!token) return;
    try {
      await updateStylePreferences(prefs);
    } catch {
      // Non-blocking — prefs are still saved locally; we'll retry on next sign-in.
    }
  }

  async function handleContinue() {
    await AsyncStorage.setItem('glimmr_onboarding_done', '1');
    await AsyncStorage.setItem('glimmr_culture_pref', JSON.stringify(selected));
    await syncToServerIfSignedIn(selected);
    router.replace('/(tabs)/outfit');
  }

  async function handleSkip() {
    const fallback = ['western'];
    await AsyncStorage.setItem('glimmr_onboarding_done', '1');
    await AsyncStorage.setItem('glimmr_culture_pref', JSON.stringify(fallback));
    await syncToServerIfSignedIn(fallback);
    router.replace('/(tabs)/outfit');
  }

  const accent = featureAccent.outfit.primary;

  return (
    <Screen
      scroll
      padded={false}
      footer={
        <View style={s.footer}>
          <Button label="Continue" onPress={handleContinue} disabled={selected.length === 0} />
          <Button label="Skip for now" onPress={handleSkip} variant="ghost" />
        </View>
      }
    >
      <TopBar variant="wordmark" leftAction={{ icon: Menu, onPress: () => {} }} />

      <View style={s.header}>
        <Heading level={1}>What's your style?</Heading>
        <View style={s.gap} />
        <Text variant="body" color="textSecondary">
          Help us personalize your experience. You can change this anytime in Settings.
        </Text>
      </View>

      <View style={s.list}>
        {STYLE_OPTIONS.map(({ key, label, Icon }) => {
          const isSelected = selected.includes(key);
          const iconColor = isSelected ? accent : colors.mutedUmber;
          return (
            <Card
              key={key}
              onPress={() => toggle(key)}
              selected={isSelected}
              padded={false}
            >
              <View style={s.rowInner}>
                <View style={[s.iconBox, isSelected && s.iconBoxSelected]}>
                  <Icon size={18} color={iconColor} />
                </View>
                <View style={s.rowLabel}>
                  <Text variant="bodyMedium">{label}</Text>
                </View>
                <Circle
                  size={22}
                  color={isSelected ? accent : colors.mutedUmber}
                  fill={isSelected ? accent : 'none'}
                />
              </View>
            </Card>
          );
        })}
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  header: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
  },
  gap: {
    height: spacing.sm,
  },
  list: {
    paddingHorizontal: spacing.lg,
    marginTop: spacing.lg,
    gap: spacing.sm,
    paddingBottom: spacing.md,
  },
  rowInner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    gap: spacing.md,
  },
  iconBox: {
    width: spacing.xxl,
    height: spacing.xxl,
    borderRadius: radius.sm,
    backgroundColor: colors.warmBeige,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBoxSelected: {
    backgroundColor: colors.roseSand,
  },
  rowLabel: {
    flex: 1,
  },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
    backgroundColor: colors.background,
    gap: spacing.xs,
  },
});
