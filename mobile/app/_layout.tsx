import {
  PlayfairDisplay_500Medium,
} from '@expo-google-fonts/playfair-display';
import {
  DMSans_400Regular,
  DMSans_500Medium,
} from '@expo-google-fonts/dm-sans';
import { useFonts } from 'expo-font';
import { router, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import 'react-native-reanimated';

export {
  ErrorBoundary,
} from 'expo-router';

export const unstable_settings = {
  initialRouteName: '(tabs)',
};

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    PlayfairDisplay_500Medium,
    DMSans_400Regular,
    DMSans_500Medium,
  });

  useEffect(() => {
    if (error) throw error;
  }, [error]);

  useEffect(() => {
    if (loaded) {
      initApp();
    }
  }, [loaded]);

  async function initApp() {
    try {
      const pendingRaw = await AsyncStorage.getItem('glimmr_pending_result');
      if (pendingRaw) {
        try {
          const parsed = JSON.parse(pendingRaw);
          if (parsed?.guest === true) {
            await AsyncStorage.removeItem('glimmr_pending_result');
          }
        } catch {
          await AsyncStorage.removeItem('glimmr_pending_result');
        }
      }

      const done = await AsyncStorage.getItem('glimmr_onboarding_done');
      if (!done) {
        router.replace('/onboarding');
      }
    } finally {
      SplashScreen.hideAsync();
    }
  }

  if (!loaded) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <Stack>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false, animation: 'none' }} />
        <Stack.Screen name="outfit-results" options={{ headerShown: false }} />
        <Stack.Screen name="henna-results" options={{ headerShown: false }} />
        <Stack.Screen name="henna-tutorial" options={{ headerShown: false }} />
        <Stack.Screen name="henna-artists" options={{ headerShown: false }} />
        <Stack.Screen name="nails-results" options={{ headerShown: false }} />
        <Stack.Screen name="nails-salons" options={{ headerShown: false }} />
        <Stack.Screen name="nails-products" options={{ headerShown: false }} />
        <Stack.Screen name="sign-in" options={{ headerShown: false }} />
        <Stack.Screen name="register" options={{ headerShown: false }} />
        <Stack.Screen name="profile" options={{ headerShown: false }} />
        <Stack.Screen name="_design-preview" options={{ headerShown: false }} />
        <Stack.Screen name="modal" options={{ presentation: 'modal' }} />
      </Stack>
    </SafeAreaProvider>
  );
}
