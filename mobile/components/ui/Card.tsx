import React, { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors, featureAccent, FeatureType, radius, shadows, spacing } from '@/lib/theme';

type CardVariant = 'default' | 'elevated' | 'flat' | 'outlined';

interface CardProps {
  children: ReactNode;
  variant?: CardVariant;
  feature?: FeatureType;
  padded?: boolean;
  onPress?: () => void;
  selected?: boolean;
}

export default function Card({
  children,
  variant = 'default',
  feature,
  padded = true,
  onPress,
  selected = false,
}: CardProps) {
  const featureTint = feature
    ? `${featureAccent[feature].soft}26`  // 15% opacity via hex (~26 in hex)
    : undefined;

  const selectedBorderColor = feature
    ? featureAccent[feature].primary
    : colors.terracotta;

  const containerStyle = [
    styles.base,
    variantStyles[variant],
    padded && styles.padded,
    featureTint ? { backgroundColor: featureTint } : variantBackground(variant),
    selected && { borderWidth: 1.5, borderColor: selectedBorderColor },
  ];

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [containerStyle, pressed && styles.pressed]}
      >
        {children}
      </Pressable>
    );
  }

  return <View style={containerStyle}>{children}</View>;
}

function variantBackground(variant: CardVariant) {
  switch (variant) {
    case 'outlined':
      return { backgroundColor: 'transparent' };
    default:
      return { backgroundColor: colors.surface };
  }
}

const variantStyles: Record<CardVariant, object> = {
  default: {
    ...shadows.card,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
  },
  elevated: {
    ...shadows.elevated,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
  },
  flat: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
  },
  outlined: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: colors.borderSoft,
    borderRadius: radius.xl,
  },
};

const styles = StyleSheet.create({
  base: {
    overflow: 'hidden',
  },
  padded: {
    padding: spacing.md,
  },
  pressed: {
    opacity: 0.92,
  },
});
