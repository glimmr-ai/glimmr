import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Linking, Pressable, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { ChevronLeft, ExternalLink } from 'lucide-react-native';
import Screen from '@/components/ui/Screen';
import TopBar from '@/components/ui/TopBar';
import Card from '@/components/ui/Card';
import Heading from '@/components/ui/Heading';
import Text from '@/components/ui/Text';
import Button from '@/components/ui/Button';
import Chip from '@/components/ui/Chip';
import ProfileAvatarButton from '@/components/ui/ProfileAvatarButton';
import { ApiError, getNailDesign, NailProductRec } from '@/lib/api';
import { colors, featureAccent, radius, spacing } from '@/lib/theme';

export default function NailsProductsScreen() {
  const { designId } = useLocalSearchParams<{ designId: string }>();
  const [products, setProducts] = useState<NailProductRec[]>([]);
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
      setProducts(res.data.productRecommendations ?? []);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load products.');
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
        <Text variant="label" color="peacock">shop the look</Text>
        <Heading level={1}>
          {loading ? 'Loading…' : products.length > 0 ? `${products.length} product${products.length === 1 ? '' : 's'}` : 'No products yet'}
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

      {!loading && products.length > 0 && (
        <View style={s.cardList}>
          {products.map((p, i) => (
            <ProductCard key={i} product={p} accent={accent} />
          ))}
        </View>
      )}

      <View style={s.bottomPad} />
    </Screen>
  );
}

function ProductCard({ product, accent }: { product: NailProductRec; accent: string }) {
  const buyUrl = product.amazonLinks?.[0]?.url ?? product.purchaseUrl;
  const priceLabel = product.price?.amount
    ? `${formatPrice(product.price.amount, product.price.currency)}`
    : product.amazonLinks?.[0]?.price
    ? `$${product.amazonLinks[0].price.toFixed(2)}`
    : null;

  return (
    <Card variant="elevated" padded={false}>
      <View style={s.row}>
        {product.imageUrl ? (
          <Image source={{ uri: product.imageUrl }} style={s.thumb} resizeMode="cover" />
        ) : (
          <View style={[s.thumb, s.thumbPlaceholder]}>
            {product.hexCode ? <View style={[s.swatch, { backgroundColor: product.hexCode }]} /> : null}
          </View>
        )}
        <View style={s.body}>
          <View>
            {product.brand ? <Text variant="caption" color="softUmber">{product.brand}</Text> : null}
            <Heading level={3}>{product.name}</Heading>
          </View>
          <View style={s.metaRow}>
            {product.hexCode ? <View style={[s.miniSwatch, { backgroundColor: product.hexCode }]} /> : null}
            {priceLabel ? <Text variant="bodySmallMedium" color="peacock">{priceLabel}</Text> : null}
            {product.beginnerFriendly ? (
              <Chip label="beginner-friendly" selected={false} onPress={() => {}} feature="nails" size="small" />
            ) : null}
          </View>
          {buyUrl ? (
            <Pressable
              onPress={() => Linking.openURL(buyUrl).catch(() => {})}
              style={({ pressed }) => [s.buyBtn, pressed && { opacity: 0.85 }]}
            >
              <Text variant="bodySmallMedium" color="peacock">View on Amazon</Text>
              <ExternalLink size={14} color={accent} />
            </Pressable>
          ) : null}
        </View>
      </View>
    </Card>
  );
}

function formatPrice(amount: number, currency?: string): string {
  const c = currency ?? 'USD';
  if (c === 'USD') return `$${amount.toFixed(2)}`;
  return `${amount.toFixed(2)} ${c}`;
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
  row: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.md,
  },
  thumb: {
    width: 88,
    height: 88,
    borderRadius: radius.md,
    backgroundColor: colors.warmBeige,
  },
  thumbPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatch: {
    width: 48,
    height: 48,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  body: {
    flex: 1,
    gap: spacing.sm,
    justifyContent: 'space-between',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  miniSwatch: {
    width: 16,
    height: 16,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  buyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.peacockSoft + '40',
  },
  bottomPad: { height: spacing.xl },
});
