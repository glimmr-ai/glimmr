import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { ChevronLeft, Globe, AtSign, MapPin, Phone, Star } from 'lucide-react-native';
import Screen from '@/components/ui/Screen';
import TopBar from '@/components/ui/TopBar';
import Card from '@/components/ui/Card';
import Heading from '@/components/ui/Heading';
import Text from '@/components/ui/Text';
import Chip from '@/components/ui/Chip';
import Button from '@/components/ui/Button';
import ProfileAvatarButton from '@/components/ui/ProfileAvatarButton';
import { ApiError, getHennaDesign, HennaArtistRec } from '@/lib/api';
import { colors, featureAccent, radius, spacing } from '@/lib/theme';

export default function HennaArtistsScreen() {
  const { designId } = useLocalSearchParams<{ designId: string }>();
  const [artists, setArtists] = useState<HennaArtistRec[]>([]);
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
      const res = await getHennaDesign(id);
      setArtists(res.data.artistRecommendations ?? []);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load artists.');
    } finally {
      setLoading(false);
    }
  }

  const accent = featureAccent.henna.primary;

  return (
    <Screen scroll padded={false}>
      <TopBar
        variant="wordmark"
        leftAction={{ icon: ChevronLeft, onPress: () => router.back() }}
        rightAction={<ProfileAvatarButton />}
      />

      <View style={s.header}>
        <Text variant="label" color="amethyst">artists near you</Text>
        <Heading level={1}>
          {loading
            ? 'Loading…'
            : artists.length > 0
            ? `${artists.length} henna artist${artists.length === 1 ? '' : 's'}`
            : 'No artists found'}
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

      {!loading && !error && artists.length === 0 && (
        <View style={s.errorBox}>
          <Text variant="body" color="textSecondary" align="center">
            Add a city when you generate a design to find henna artists near you.
          </Text>
        </View>
      )}

      {!loading && artists.length > 0 && (
        <View style={s.cardList}>
          {artists.map((artist, i) => (
            <ArtistCard key={i} artist={artist} accent={accent} />
          ))}
        </View>
      )}

      <View style={s.bottomPad} />
    </Screen>
  );
}

function ArtistCard({ artist, accent }: { artist: HennaArtistRec; accent: string }) {
  function open(url?: string | null) {
    if (!url) return;
    Linking.openURL(url).catch(() => {});
  }

  function openPhone(phone?: string) {
    if (!phone) return;
    Linking.openURL(`tel:${phone}`).catch(() => {});
  }

  return (
    <Card variant="elevated" padded={false}>
      {artist.photoUrl ? (
        <Image source={{ uri: artist.photoUrl }} style={s.coverImage} resizeMode="cover" />
      ) : null}

      <View style={s.cardBody}>
        <View style={s.titleRow}>
          <Heading level={3}>{artist.name}</Heading>
          {artist.isInstagramArtist ? (
            <View style={s.igBadge}>
              <AtSign size={12} color={colors.textInverse} />
              <Text variant="caption" color="textInverse">IG artist</Text>
            </View>
          ) : null}
        </View>

        <View style={s.metaRow}>
          {typeof artist.rating === 'number' ? (
            <View style={s.metaItem}>
              <Star size={14} color={colors.warning} />
              <Text variant="caption" color="textSecondary">{artist.rating.toFixed(1)}</Text>
            </View>
          ) : null}
          {typeof artist.distance === 'number' ? (
            <View style={s.metaItem}>
              <MapPin size={14} color={colors.textMuted} />
              <Text variant="caption" color="textSecondary">
                {artist.distance.toFixed(1)} {artist.distanceUnit ?? 'mi'}
              </Text>
            </View>
          ) : null}
          {artist.instagramFollowers ? (
            <Text variant="caption" color="textMuted">
              {formatFollowers(artist.instagramFollowers)} followers
            </Text>
          ) : null}
        </View>

        {artist.address ? (
          <Text variant="bodySmall" color="textSecondary">{artist.address}</Text>
        ) : null}

        {artist.instagramBio ? (
          <Text variant="bodySmall" color="textSecondary" numberOfLines={3}>
            {artist.instagramBio}
          </Text>
        ) : null}

        {artist.specialties && artist.specialties.length > 0 ? (
          <View style={s.specialties}>
            {artist.specialties.slice(0, 4).map((sp, i) => (
              <Chip key={i} label={sp} selected={false} onPress={() => {}} feature="henna" size="small" />
            ))}
          </View>
        ) : null}

        {artist.portfolioImages && artist.portfolioImages.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.portfolioRow}>
            {artist.portfolioImages.slice(0, 6).map((url, i) => (
              <Image key={i} source={{ uri: url }} style={s.portfolioImage} resizeMode="cover" />
            ))}
          </ScrollView>
        )}

        <View style={s.actionRow}>
          {artist.instagramUrl ? (
            <Pressable onPress={() => open(artist.instagramUrl)} style={({ pressed }) => [s.actionBtn, pressed && { opacity: 0.85 }]}>
              <AtSign size={16} color={accent} />
              <Text variant="bodySmallMedium" color="amethyst">Instagram</Text>
            </Pressable>
          ) : null}
          {artist.googleMapsUrl ? (
            <Pressable onPress={() => open(artist.googleMapsUrl)} style={({ pressed }) => [s.actionBtn, pressed && { opacity: 0.85 }]}>
              <MapPin size={16} color={accent} />
              <Text variant="bodySmallMedium" color="amethyst">Maps</Text>
            </Pressable>
          ) : null}
          {artist.phone ? (
            <Pressable onPress={() => openPhone(artist.phone)} style={({ pressed }) => [s.actionBtn, pressed && { opacity: 0.85 }]}>
              <Phone size={16} color={accent} />
              <Text variant="bodySmallMedium" color="amethyst">Call</Text>
            </Pressable>
          ) : null}
          {artist.websiteUrl ? (
            <Pressable onPress={() => open(artist.websiteUrl)} style={({ pressed }) => [s.actionBtn, pressed && { opacity: 0.85 }]}>
              <Globe size={16} color={accent} />
              <Text variant="bodySmallMedium" color="amethyst">Website</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </Card>
  );
}

function formatFollowers(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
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
    backgroundColor: featureAccent.henna.primary,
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
  specialties: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  portfolioRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  portfolioImage: {
    width: 96,
    height: 96,
    borderRadius: radius.md,
    backgroundColor: colors.warmBeige,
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
    backgroundColor: colors.amethystSoft + '40',
  },
  bottomPad: { height: spacing.xl },
});
