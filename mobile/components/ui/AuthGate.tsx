import React from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Lock } from 'lucide-react-native';
import Heading from './Heading';
import Text from './Text';
import Button from './Button';
import { spacing } from '@/lib/theme';

interface AuthGateProps {
  feature: string;
  accent: string;
}

export default function AuthGate({ feature, accent }: AuthGateProps) {
  return (
    <View style={s.container}>
      <View style={[s.icon, { backgroundColor: accent + '22' }]}>
        <Lock size={32} color={accent} />
      </View>
      <Heading level={2} align="center">Sign in to use {feature}</Heading>
      <Text variant="body" color="textSecondary" align="center">
        Create a free account to generate and save your designs
      </Text>
      <View style={s.buttons}>
        <Button label="Sign in" onPress={() => router.push('/sign-in')} />
        <Button label="Create account" variant="secondary" onPress={() => router.push('/register')} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    gap: spacing.md,
    paddingBottom: spacing.xxxl,
  },
  icon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  buttons: {
    width: '100%',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
});
