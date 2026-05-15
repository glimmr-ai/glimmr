import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Linking, Pressable, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { AtSign, ChevronLeft, MapPin, Phone, Star } from 'lucide-react-native';
import Screen from '@/components/ui/Screen';
import TopBar from '@/components/ui/TopBar';
import Card from '@/components/ui/Card';
import Heading from '@/components/ui/Heading';
import Text from '@/components/ui/Text';
import Button from '@/components/ui/Button';
import ProfileAvatarButton from '@/components/ui/ProfileAvatarButton';
import { ApiError, getNailDesign, NailSalonRec } from '@/lib/api';
import { colors, featureAccent, radius, spacing } from '@/lib/theme';

export default function NailsSalonsScreen() {
  const { designId } = useLocalSearchParams<{ designId: string }>();
  const [salons, setSalons] = useState<NailSalonRec[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!designId) {
      setError('Missing design id.');
      setLoading(false);
      return;
    }
    load(designId);
  }, [designId]);

  async function load(id: string) {
    setLoading(true);
    setError('');
    try {
      const res = await getNailDesign(id);
      setSalons(res.data.salonRecommendations ?? []);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load salons.');
    } finally {
      setLoading(false);
    }
  }

  const accent = featureAccent.nails.primary;

  return (
    <Screen scroll padded={false}>
      <TopBar
        variant="wordmark"
        leftAction={{ icon: ChevronLeft, onPress: () => router.back() }}
        rightAction={<ProfileAvatarButton />}
      />

      <View style={s.header}>
        <Text variant="label" color="peacock">salons near you</Text>
        <Heading level={1}>
          {loading
            ? 'Loading…'
            : salons.length > 0
            ? `${salons.length} nail salon${salons.length === 1 ? '' : 's'}`
            : 'No salons found'}
        </Heading>
      </View>

      {loading && (
        <View style={s.center}>
          <ActivityIndicator size="large" color={accent} />
        </View>
      )}

      {!loading && error ? (
        <View style={s.errorBox}>
          <Text variant="body" color="textSecondary" align="center">{error}</Text>
          {designId ? <Button label="Retry" variant="secondary" onPress={() => load(designId)} /> : null}
        </View>
      ) : null}

      {!loading && !error && salons.length === 0 && (
        <View style={s.errorBox}>
          <Text variant="body" color="textSecondary" align="center">
            Tap "Use my location" or enter a city when generating a design to see salons near you.
          </Text>
        </View>
      )}

      {!loading && salons.length > 0 && (
        <View style={s.cardList}>
          {salons.map((salon, i) => (
            <SalonCard key={i} salon={salon} accent={accent} />
          ))}
        </View>
      )}

      <View style={s.bottomPad} />
    </Screen>
  );
}

function SalonCard({ salon, accent }: { salon: NailSalonRec; accent: string }) {
  function open(url?: string | null) {
    if (!url) return;
    Linking.openURL(url).catch(() => {});
  }
  function openPhone(phone?: string) {
    if (!phone) return;
    Linking.openURL(`tel:${phone}`).catch(() => {});
  }
  function openInstagram(handle?: string) {
    if (!handle) return;
    const clean = handle.replace(/^@/, '');
    Linking.openURL(`https://instagram.com/${clean}`).catch(() => {});
  }

  return (
    <Card variant="elevated" padded={false}>
      {salon.photoUrl ? (
        <Image source={{ uri: salon.photoUrl }} style={s.coverImage} resizeMode="cover" />
      ) : null}

      <View style={s.cardBody}>
        <View style={s.titleRow}>
          <Heading level={3}>{salon.name}</Heading>
          {salon.isInstagramArtist ? (
            <View style={s.igBadge}>
              <AtSign size={12} color={colors.textInverse} />
              <Text variant="caption" color="textInverse">IG artist</Text>
            </View>
          ) : null}
        </View>

        <View style={s.metaRow}>
          {typeof salon.rating === 'number' ? (
            <View style={s.metaItem}>
              <Star size={14} color={colors.warning} />
              <Text variant="caption" color="textSecondary">{salon.rating.toFixed(1)}</Text>
            </View>
          ) : null}
          {typeof salon.distance === 'number' ? (
            <View style={s.metaItem}>
              <MapPin size={14} color={colors.textMuted} />
              <Text variant="caption" color="textSecondary">
                {salon.distance.toFixed(1)} {salon.distanceUnit ?? 'mi'}
              </Text>
            </View>
          ) : null}
        </View>

        {salon.address ? <Text variant="bodySmall" color="textSecondary">{salon.address}</Text> : null}

        <View style={s.actionRow}>
          {salon.googleMapsUrl ? (
            <Pressable onPress={() => open(salon.googleMapsUrl)} style={({ pressed }) => [s.actionBtn, pressed && { opacity: 0.85 }]}>
              <MapPin size={16} color={accent} />
              <Text variant="bodySmallMedium" color="peacock">Maps</Text>
            </Pressable>
          ) : null}
          {salon.phone ? (
            <Pressable onPress={() => openPhone(salon.phone)} style={({ pressed }) => [s.actionBtn, pressed && { opacity: 0.85 }]}>
              <Phone size={16} color={accent} />
              <Text variant="bodySmallMedium" color="peacock">Call</Text>
            </Pressable>
          ) : null}
          {salon.instagramHandle ? (
            <Pressable onPress={() => openInstagram(salon.instagramHandle)} style={({ pressed }) => [s.actionBtn, pressed && { opacity: 0.85 }]}>
              <AtSign size={16} color={accent} />
              <Text variant="bodySmallMedium" color="peacock">Instagram</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </Card>
  );
}

const s = StyleSheet.create({
  header: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
    gap: spacing.xs,
  },
  center: { paddingVertical: spacing.xxxl, alignItems: 'center' },
  errorBox: {
    paddingVertical: spacing.xxxl,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    gap: spacing.md,
  },
  cardList: {
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
  },
  coverImage: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    backgroundColor: colors.warmBeige,
  },
  cardBody: {
    padding: spacing.md,
    gap: spacing.sm,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  igBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: featureAccent.nails.primary,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    paddingTop: spacing.xs,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.peacockSoft + '40',
  },
  bottomPad: { height: spacing.xl },
});
