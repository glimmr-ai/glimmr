import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ChevronLeft } from 'lucide-react-native';
import Screen from '@/components/ui/Screen';
import TopBar from '@/components/ui/TopBar';
import Heading from '@/components/ui/Heading';
import Text from '@/components/ui/Text';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import { register, updateStylePreferences, ApiError } from '@/lib/api';
import { spacing } from '@/lib/theme';

export default function RegisterScreen() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleRegister() {
    setError('');
    if (!name.trim()) { setError('Please enter your name.'); return; }
    if (!email.trim()) { setError('Please enter your email.'); return; }
    if (password.length < 6) { setError('Password must be at least 6 characters.'); return; }

    setLoading(true);
    try {
      const res = await register(name.trim(), email.trim().toLowerCase(), password);
      await AsyncStorage.setItem('glimmr_token', res.data.token);
      await AsyncStorage.setItem('glimmr_user', JSON.stringify(res.data.user));

      // New account — push any local onboarding preferences up to the server.
      const localRaw = await AsyncStorage.getItem('glimmr_culture_pref');
      const localPrefs: string[] = localRaw ? JSON.parse(localRaw) : [];
      if (Array.isArray(localPrefs) && localPrefs.length > 0) {
        try { await updateStylePreferences(localPrefs); } catch { /* non-blocking */ }
      }

      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace('/(tabs)/outfit');
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Something went wrong. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen
      scroll
      padded={false}
      footer={
        <View style={s.footer}>
          <Button
            label={loading ? 'Creating account…' : 'Create account'}
            onPress={handleRegister}
            disabled={loading}
          />
          <View style={s.switchRow}>
            <Text variant="body" color="textSecondary">Already have an account?</Text>
            <Button label="Sign in" variant="ghost" onPress={() => router.replace('/sign-in')} />
          </View>
        </View>
      }
    >
      <TopBar variant="wordmark" leftAction={{ icon: ChevronLeft, onPress: () => router.back() }} />

      <View style={s.header}>
        <Heading level={1}>Create account</Heading>
        <Text variant="body" color="textSecondary">
          Join Glimmr to save your looks and access all features
        </Text>
      </View>

      <View style={s.form}>
        <Input
          label="Name"
          placeholder="Your name"
          value={name}
          onChangeText={text => { setName(text); setError(''); }}
          autoComplete="name"
        />
        <Input
          label="Email"
          placeholder="you@example.com"
          value={email}
          onChangeText={text => { setEmail(text); setError(''); }}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
        />
        <Input
          label="Password"
          placeholder="At least 6 characters"
          value={password}
          onChangeText={text => { setPassword(text); setError(''); }}
          secureTextEntry
          autoComplete="new-password"
        />
        {error ? (
          <Text variant="caption" color="terracotta">{error}</Text>
        ) : null}
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  header: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    gap: spacing.sm,
  },
  form: {
    paddingHorizontal: spacing.lg,
    marginTop: spacing.xl,
    gap: spacing.md,
  },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
    gap: spacing.sm,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
