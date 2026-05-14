import { Redirect } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';

export default function Index() {
  const [onboardingDone, setOnboardingDone] = useState<boolean | null>(null);

  useEffect(() => {
    AsyncStorage.getItem('glimmr_onboarding_done').then((v) => {
      setOnboardingDone(!!v);
    });
  }, []);

  if (onboardingDone === null) return null;
  return onboardingDone
    ? <Redirect href="/(tabs)/outfit" />
    : <Redirect href="/onboarding" />;
}
