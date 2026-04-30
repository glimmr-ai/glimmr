import React, { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { Clock, LogIn } from 'lucide-react-native';
import Screen from '@/components/ui/Screen';
import TopBar from '@/components/ui/TopBar';
import Card from '@/components/ui/Card';
import Heading from '@/components/ui/Heading';
import Text from '@/components/ui/Text';
import Button from '@/components/ui/Button';
import { getGuestResults, GuestResult } from '@/lib/guestStorage';
import { colors, featureAccent, radius, spacing } from '@/lib/theme';

export default function HistoryScreen() {
  const [isGuest, setIsGuest] = useState(true);
  const [guestResults, setGuestResults] = useState<GuestResult[]>([]);

  useFocusEffect(
    useCallback(() => {
      AsyncStorage.getItem('glimmr_token').then(token => {
        setIsGuest(!token);
      });
      getGuestResults().then(setGuestResults);
    }, [])
  );

  return (
    <Screen scroll padded={false}>
      <TopBar variant="title" title="History" />

      {isGuest && (
        <View style={s.banner}>
          <Card variant="flat" padded={false}>
            <View style={s.bannerInner}>
              <LogIn size={18} color={featureAccent.outfit.primary} />
              <View style={s.bannerText}>
                <Text variant="bodyMedium">Sign in to sync across devices</Text>
                <Text variant="caption" color="textSecondary">
                  Device results shown below
                </Text>
              </View>
              <Button label="Sign in" variant="ghost" onPress={() => router.push('/sign-in')} />
            </View>
          </Card>
        </View>
      )}

      {guestResults.length === 0 ? (
        <View style={s.empty}>
          <Clock size={48} color={colors.mutedUmber} strokeWidth={1.5} />
          <View style={s.emptyText}>
            <Heading level={2} align="center">No results yet</Heading>
            <Text variant="body" color="textSecondary" align="center">
              Analyze your first outfit to see results here
            </Text>
          </View>
        </View>
      ) : (
        <View style={s.list}>
          <Text variant="label" color="softUmber">
            {guestResults.length} {guestResults.length === 1 ? 'result' : 'results'} on this device
          </Text>
          {guestResults.map(item => (
            <HistoryCard key={item.id} item={item} />
          ))}
        </View>
      )}
    </Screen>
  );
}

function HistoryCard({ item }: { item: GuestResult }) {
  const profile = item.analysis.styleProfile ?? item.analysis.overallStyle ?? 'Style analysis';
  const date = new Date(item.createdAt).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
  const colorPalette = (item.analysis.colorPalette ?? item.analysis.dominantColors ?? []) as string[];

  return (
    <Card variant="elevated" padded>
      <View style={s.cardRow}>
        <View style={s.cardText}>
          <Text variant="bodyMedium">{profile as string}</Text>
          <Text variant="caption" color="textSecondary">
            {item.occasion ? `${item.occasion} · ` : ''}{date}
          </Text>
        </View>
        {colorPalette.length > 0 && (
          <View style={s.swatches}>
            {colorPalette.slice(0, 4).map((color, i) => (
              <View key={i} style={[s.swatch, { backgroundColor: color }]} />
            ))}
          </View>
        )}
      </View>
    </Card>
  );
}

const s = StyleSheet.create({
  banner: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  bannerInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    backgroundColor: colors.warmBeige,
    borderRadius: radius.xl,
  },
  bannerText: {
    flex: 1,
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: spacing.xxxl,
    gap: spacing.md,
  },
  emptyText: {
    gap: spacing.xs,
  },
  list: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    gap: spacing.sm,
    paddingBottom: spacing.xl,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  cardText: {
    flex: 1,
    gap: spacing.xs,
  },
  swatches: {
    flexDirection: 'row',
    gap: 4,
  },
  swatch: {
    width: 16,
    height: 16,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
});
