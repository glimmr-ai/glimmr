import React, { ReactNode } from 'react';
import { ImageBackground, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, spacing } from '@/lib/theme';
import { SHOW_MARBLE_BG } from '@/lib/config';

const marbleBg = require('../../assets/images/vanity-bg2.png');

type BackgroundVariant = 'ivory' | 'cream' | 'umber';

const backgroundMap: Record<BackgroundVariant, string> = {
  ivory: colors.background,
  cream: colors.surface,
  umber: colors.deepUmber,
};

interface ScreenProps {
  children: ReactNode;
  background?: BackgroundVariant;
  scroll?: boolean;
  padded?: boolean;
  footer?: ReactNode;
}

export default function Screen({
  children,
  background = 'ivory',
  scroll = false,
  padded = true,
  footer,
}: ScreenProps) {
  const bg = backgroundMap[background];

  const inner = (
    <View style={[styles.inner, padded && styles.padded]}>
      {children}
    </View>
  );

  const content = (
    <SafeAreaView style={[styles.safe, { backgroundColor: bg }]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {scroll ? (
          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {inner}
          </ScrollView>
        ) : inner}
      </KeyboardAvoidingView>
      {footer}
    </SafeAreaView>
  );

  if (SHOW_MARBLE_BG && background !== 'umber') {
    return (
      <ImageBackground source={marbleBg} style={styles.flex} imageStyle={styles.marbleImage}>
        {content}
      </ImageBackground>
    );
  }

  return content;
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  flex: {
    flex: 1,
  },
  inner: {
    flex: 1,
  },
  padded: {
    paddingHorizontal: spacing.lg,
  },
  scrollContent: {
    flexGrow: 1,
  },
  marbleImage: {
    opacity: 0.08,
  },
});
