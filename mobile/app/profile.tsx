import React, { useCallback, useState } from 'react';
import { Alert, Share, StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ChevronLeft, Clock, LogIn, LogOut, Settings, Share2 } from 'lucide-react-native';
import Screen from '@/components/ui/Screen';
import TopBar from '@/components/ui/TopBar';
import Card from '@/components/ui/Card';
import Heading from '@/components/ui/Heading';
import Text from '@/components/ui/Text';
import { colors, radius, spacing } from '@/lib/theme';

interface StoredUser {
  name: string;
  email: string;
}

export default function ProfileScreen() {
  const [user, setUser] = useState<StoredUser | null>(null);

  useFocusEffect(
    useCallback(() => {
      AsyncStorage.getItem('glimmr_user').then(raw => {
        if (raw) setUser(JSON.parse(raw));
        else setUser(null);
      });
    }, [])
  );

  const initial = user?.name?.[0]?.toUpperCase() ?? 'G';

  async function handleLogOut() {
    Alert.alert('Log out', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log out',
        style: 'destructive',
        onPress: async () => {
          await AsyncStorage.multiRemove(['glimmr_token', 'glimmr_user']);
          router.replace('/(tabs)/outfit');
        },
      },
    ]);
  }

  async function handleShareProfile() {
    await Share.share({
      message: 'Check out Glimmr — AI-powered fashion for every culture. Download the app!',
    });
  }

  return (
    <Screen scroll padded={false}>
      <TopBar
        variant="title"
        title="Profile"
        leftAction={{ icon: ChevronLeft, onPress: () => router.back() }}
      />

      {/* Avatar + identity */}
      <View style={s.hero}>
        <View style={s.avatar}>
          <Heading level={2} color="textInverse" align="center">{initial}</Heading>
        </View>
        {user ? (
          <>
            <Heading level={2} align="center">{user.name}</Heading>
            <Text variant="body" color="textSecondary" align="center">{user.email}</Text>
          </>
        ) : (
          <>
            <Heading level={2} align="center">Guest</Heading>
            <Text variant="body" color="textSecondary" align="center">
              Sign in to save your looks
            </Text>
          </>
        )}
      </View>

      {/* Options */}
      <View style={s.list}>
        <ProfileRow
          icon={Share2}
          label="Share Glimmr"
          onPress={handleShareProfile}
        />
        <ProfileRow
          icon={Clock}
          label="History"
          onPress={() => { router.back(); router.push('/(tabs)/history'); }}
        />
        <ProfileRow
          icon={Settings}
          label="Settings"
          onPress={() => Alert.alert('Coming soon', 'Settings will be available in a future update.')}
        />

        {user ? (
          <ProfileRow
            icon={LogOut}
            label="Log out"
            onPress={handleLogOut}
            destructive
          />
        ) : (
          <>
            <ProfileRow
              icon={LogIn}
              label="Sign in"
              onPress={() => router.push('/sign-in')}
            />
            <ProfileRow
              icon={LogIn}
              label="Create account"
              onPress={() => router.push('/register')}
            />
          </>
        )}
      </View>
    </Screen>
  );
}

interface ProfileRowProps {
  icon: React.ComponentType<{ size: number; color: string }>;
  label: string;
  onPress: () => void;
  destructive?: boolean;
}

function ProfileRow({ icon: Icon, label, onPress, destructive }: ProfileRowProps) {
  const color = destructive ? colors.dangerMuted : colors.deepUmber;
  const textColor = destructive ? 'dangerMuted' : 'textPrimary';

  return (
    <Card variant="outlined" padded={false} onPress={onPress}>
      <View style={s.row}>
        <Icon size={20} color={color} />
        <Text variant="bodyMedium" color={textColor}>{label}</Text>
      </View>
    </Card>
  );
}

const s = StyleSheet.create({
  hero: {
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    paddingBottom: spacing.lg,
    gap: spacing.xs,
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: radius.pill,
    backgroundColor: colors.deepUmber,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  list: {
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
    paddingBottom: spacing.xl,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
  },
});
