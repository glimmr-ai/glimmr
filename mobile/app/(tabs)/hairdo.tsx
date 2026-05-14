import React, { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Menu, Scissors } from 'lucide-react-native';
import Screen from '@/components/ui/Screen';
import TopBar from '@/components/ui/TopBar';
import Heading from '@/components/ui/Heading';
import Text from '@/components/ui/Text';
import AuthGate from '@/components/ui/AuthGate';
import ProfileAvatarButton from '@/components/ui/ProfileAvatarButton';
import HamburgerMenu from '@/components/ui/HamburgerMenu';
import { featureAccent, spacing } from '@/lib/theme';

export default function HairdoScreen() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useFocusEffect(
    useCallback(() => {
      AsyncStorage.getItem('glimmr_token').then(token => setIsLoggedIn(!!token));
    }, [])
  );

  const accent = featureAccent.hairdo.primary;

  if (!isLoggedIn) {
    return (
      <Screen padded={false}>
        <TopBar variant="wordmark" leftAction={{ icon: Menu, onPress: () => setMenuOpen(true) }} rightAction={<ProfileAvatarButton />} />
        <AuthGate feature="hairdo" accent={accent} />
        <HamburgerMenu visible={menuOpen} onClose={() => setMenuOpen(false)} />
      </Screen>
    );
  }

  return (
    <Screen padded={false}>
      <TopBar variant="wordmark" leftAction={{ icon: Menu, onPress: () => setMenuOpen(true) }} rightAction={<ProfileAvatarButton />} />
      <View style={s.comingSoon}>
        <View style={[s.icon, { backgroundColor: accent + '22' }]}>
          <Scissors size={36} color={accent} strokeWidth={1.5} />
        </View>
        <Heading level={2} align="center">Hairdo coming soon</Heading>
        <Text variant="body" color="textSecondary" align="center">
          AI hairstyle suggestions are on the way. We'll let you know when it's ready.
        </Text>
      </View>
      <HamburgerMenu visible={menuOpen} onClose={() => setMenuOpen(false)} />
    </Screen>
  );
}

const s = StyleSheet.create({
  comingSoon: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    gap: spacing.md,
    paddingBottom: spacing.xxxl,
  },
  icon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
});
