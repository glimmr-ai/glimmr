import React, { useCallback, useState } from 'react';
import { Image, ScrollView, StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Clock, LogIn, Menu } from 'lucide-react-native';
import Screen from '@/components/ui/Screen';
import TopBar from '@/components/ui/TopBar';
import Card from '@/components/ui/Card';
import Heading from '@/components/ui/Heading';
import Text from '@/components/ui/Text';
import Button from '@/components/ui/Button';
import Chip from '@/components/ui/Chip';
import ProfileAvatarButton from '@/components/ui/ProfileAvatarButton';
import HamburgerMenu from '@/components/ui/HamburgerMenu';
import {
  getMyHennaDesigns,
  getMyNailDesigns,
  getMyStyleSessions,
  HennaDesignListItem,
  NailDesignListItem,
  StyleSessionListItem,
} from '@/lib/api';
import { getGuestResults, GuestResult } from '@/lib/guestStorage';
import { colors, featureAccent, FeatureType, radius, spacing } from '@/lib/theme';

type FilterValue = 'all' | 'style' | 'henna' | 'nails';

type FeedItem =
  | { kind: 'style-server'; id: string; createdAt: string; data: StyleSessionListItem }
  | { kind: 'style-guest'; id: string; createdAt: string; data: GuestResult }
  | { kind: 'henna'; id: string; createdAt: string; data: HennaDesignListItem }
  | { kind: 'nails'; id: string; createdAt: string; data: NailDesignListItem };

const FILTERS: { value: FilterValue; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'style', label: 'Style' },
  { value: 'henna', label: 'Henna' },
  { value: 'nails', label: 'Nails' },
];

export default function HistoryScreen() {
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [items, setItems] = useState<FeedItem[]>([]);
  const [filter, setFilter] = useState<FilterValue>('all');
  const [loading, setLoading] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [])
  );

  async function load() {
    setLoading(true);

    const token = await AsyncStorage.getItem('glimmr_token');
    const signedIn = !!token;
    setIsSignedIn(signedIn);

    const guests = await getGuestResults();
    const guestItems: FeedItem[] = guests.map(g => ({
      kind: 'style-guest',
      id: `guest-${g.id}`,
      createdAt: g.createdAt,
      data: g,
    }));

    if (!signedIn) {
      setItems(guestItems);
      setLoading(false);
      return;
    }

    const [styleRes, hennaRes, nailRes] = await Promise.allSettled([
      getMyStyleSessions(),
      getMyHennaDesigns(),
      getMyNailDesigns(),
    ]);

    const serverItems: FeedItem[] = [];

    if (styleRes.status === 'fulfilled') {
      styleRes.value.data.sessions.forEach(s => {
        serverItems.push({ kind: 'style-server', id: `style-${s._id}`, createdAt: s.createdAt, data: s });
      });
    }
    if (hennaRes.status === 'fulfilled') {
      hennaRes.value.data.designs.forEach(d => {
        serverItems.push({ kind: 'henna', id: `henna-${d._id}`, createdAt: d.createdAt, data: d });
      });
    }
    if (nailRes.status === 'fulfilled') {
      nailRes.value.data.designs.forEach(d => {
        serverItems.push({ kind: 'nails', id: `nails-${d._id}`, createdAt: d.createdAt, data: d });
      });
    }

    const merged = [...serverItems, ...guestItems].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    setItems(merged);
    setLoading(false);
  }

  function isStyle(it: FeedItem) {
    return it.kind === 'style-server' || it.kind === 'style-guest';
  }
  const filtered = filter === 'all'
    ? items
    : filter === 'style'
    ? items.filter(isStyle)
    : items.filter(it => it.kind === filter);

  async function handleItemPress(it: FeedItem) {
    if (it.kind === 'henna') {
      router.push({ pathname: '/henna-results', params: { designId: it.data._id } });
      return;
    }
    if (it.kind === 'nails') {
      router.push({ pathname: '/nails-results', params: { designId: it.data._id } });
      return;
    }
    if (it.kind === 'style-server') {
      const pending = {
        analysis: it.data.analysis ?? {},
        sessionId: it.data._id,
        guest: false,
      };
      await AsyncStorage.setItem('glimmr_pending_result', JSON.stringify(pending));
      router.push('/outfit-results');
      return;
    }
    if (it.kind === 'style-guest') {
      const pending = {
        analysis: it.data.analysis,
        guestResultId: it.data.id,
        guest: true,
      };
      await AsyncStorage.setItem('glimmr_pending_result', JSON.stringify(pending));
      router.push('/outfit-results');
      return;
    }
  }

  return (
    <Screen scroll padded={false}>
      <TopBar
        variant="wordmark"
        leftAction={{ icon: Menu, onPress: () => setMenuOpen(true) }}
        rightAction={<ProfileAvatarButton />}
      />

      <View style={s.header}>
        <Heading level={1}>Your history</Heading>
        <Text variant="body" color="textSecondary">
          Everything you've made — tap a card to revisit it
        </Text>
      </View>

      {!isSignedIn && (
        <View style={s.bannerWrap}>
          <Card variant="flat" padded={false}>
            <View style={s.banner}>
              <LogIn size={18} color={featureAccent.outfit.primary} />
              <View style={s.bannerText}>
                <Text variant="bodyMedium">Sign in to sync across devices</Text>
                <Text variant="caption" color="textSecondary">
                  Showing results from this device only
                </Text>
              </View>
              <Button label="Sign in" variant="ghost" onPress={() => router.push('/sign-in')} />
            </View>
          </Card>
        </View>
      )}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={s.filterRow}
      >
        {FILTERS.map(f => (
          <Chip
            key={f.value}
            label={f.label}
            selected={filter === f.value}
            onPress={() => setFilter(f.value)}
          />
        ))}
      </ScrollView>

      {loading && items.length === 0 ? (
        <View style={s.empty}>
          <Text variant="body" color="textSecondary">Loading…</Text>
        </View>
      ) : filtered.length === 0 ? (
        <EmptyState filter={filter} />
      ) : (
        <View style={s.feed}>
          {filtered.map(it => (
            <FeedCard key={it.id} item={it} onPress={() => handleItemPress(it)} />
          ))}
        </View>
      )}

      <View style={s.bottomPad} />
      <HamburgerMenu visible={menuOpen} onClose={() => setMenuOpen(false)} />
    </Screen>
  );
}

function FeedCard({ item, onPress }: { item: FeedItem; onPress: () => void }) {
  const meta = describe(item);
  return (
    <Card variant="elevated" padded={false} onPress={onPress}>
      {meta.imageUrl ? (
        <Image source={{ uri: meta.imageUrl }} style={s.cardImage} resizeMode="cover" />
      ) : (
        <View style={[s.cardImage, s.imagePlaceholder]}>
          <Clock size={28} color={colors.textMuted} />
        </View>
      )}
      <View style={s.cardBody}>
        <View style={s.titleRow}>
          <Heading level={3}>{meta.title}</Heading>
          <View style={[s.featurePill, { backgroundColor: featureAccent[meta.feature].primary }]}>
            <Text variant="caption" color="textInverse">{meta.featureLabel}</Text>
          </View>
        </View>
        <Text variant="caption" color="textMuted">{formatDate(item.createdAt)}</Text>
        {meta.badges.length > 0 ? (
          <View style={s.badges}>
            {meta.badges.map((b, i) => (
              <Chip key={i} label={b} selected={false} onPress={() => {}} feature={meta.feature} size="small" />
            ))}
          </View>
        ) : null}
      </View>
    </Card>
  );
}

function EmptyState({ filter }: { filter: FilterValue }) {
  const messages: Record<FilterValue, { title: string; cta?: { label: string; route: string } }> = {
    all: { title: "You haven't made anything yet", cta: { label: 'Try Outfit', route: '/(tabs)/outfit' } },
    style: { title: 'No outfit analyses yet', cta: { label: 'Start an analysis', route: '/(tabs)/outfit' } },
    henna: { title: 'No henna designs yet', cta: { label: 'Create a design', route: '/(tabs)/henna' } },
    nails: { title: 'No nail designs yet', cta: { label: 'Create a design', route: '/(tabs)/nails' } },
  };
  const m = messages[filter];
  return (
    <View style={s.empty}>
      <Text variant="body" color="textSecondary" align="center">{m.title}</Text>
      {m.cta ? (
        <Button label={m.cta.label} variant="secondary" onPress={() => router.push(m.cta!.route as never)} />
      ) : null}
    </View>
  );
}

interface CardMeta {
  title: string;
  imageUrl: string | null;
  feature: FeatureType;
  featureLabel: string;
  badges: string[];
}

function describe(item: FeedItem): CardMeta {
  switch (item.kind) {
    case 'style-server': {
      const sess = item.data;
      return {
        title: sess.analysis?.styleProfile ?? 'Style analysis',
        imageUrl: sess.photos?.[0] ?? null,
        feature: 'outfit',
        featureLabel: 'Style',
        badges: typeof sess.analysis?.confidence === 'number'
          ? [`${sess.analysis.confidence}% match`]
          : [],
      };
    }
    case 'style-guest': {
      const a = item.data.analysis;
      return {
        title: (a.styleProfile ?? a.overallStyle ?? 'Style analysis') as string,
        imageUrl: null,
        feature: 'outfit',
        featureLabel: 'Style',
        badges: typeof a.confidence === 'number' ? [`${a.confidence}% match`] : [],
      };
    }
    case 'henna': {
      const d = item.data;
      const badges: string[] = [];
      if (d.bodyPart) badges.push(d.bodyPart);
      if (d.complexity) badges.push(d.complexity);
      return { title: d.title, imageUrl: d.primaryImage, feature: 'henna', featureLabel: 'Henna', badges };
    }
    case 'nails': {
      const d = item.data;
      const badges: string[] = [];
      if (d.nailShape) badges.push(d.nailShape);
      if (d.style) badges.push(d.style);
      return { title: d.title, imageUrl: d.primaryImage, feature: 'nails', featureLabel: 'Nails', badges };
    }
  }
}

function formatDate(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  } catch {
    return '';
  }
}

const s = StyleSheet.create({
  header: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
    gap: spacing.xs,
  },
  bannerWrap: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
  },
  bannerText: {
    flex: 1,
    gap: 2,
  },
  filterRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  feed: {
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
    paddingTop: spacing.sm,
  },
  cardImage: {
    width: '100%',
    aspectRatio: 16 / 9,
    backgroundColor: colors.warmBeige,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
  },
  imagePlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardBody: {
    padding: spacing.md,
    gap: spacing.xs,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  featurePill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    paddingTop: spacing.xs,
  },
  empty: {
    paddingVertical: spacing.xxxl,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    gap: spacing.md,
  },
  bottomPad: {
    height: spacing.xl,
  },
});
