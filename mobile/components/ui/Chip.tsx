import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { colors, featureAccent, FeatureType, radius, spacing, typography } from '@/lib/theme';

type ChipSize = 'medium' | 'small';

interface ChipProps {
  label: string;
  selected: boolean;
  onPress: () => void;
  feature?: FeatureType;
  size?: ChipSize;
}

export default function Chip({
  label,
  selected,
  onPress,
  feature,
  size = 'medium',
}: ChipProps) {
  const accent = feature ? featureAccent[feature].primary : colors.terracotta;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        sizeStyles[size],
        {
          backgroundColor: selected ? accent : colors.surface,
          borderColor: accent,
        },
        pressed && styles.pressed,
      ]}
      accessibilityRole="button"
      accessibilityState={{ selected }}
    >
      <Text
        style={[
          size === 'small' ? typography.caption : typography.bodySmall,
          { color: selected ? colors.textInverse : accent },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const sizeStyles: Record<ChipSize, object> = {
  medium: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  small: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
  },
};

const styles = StyleSheet.create({
  base: {
    borderWidth: 1,
    borderRadius: radius.pill,
    alignSelf: 'flex-start',
  },
  pressed: {
    opacity: 0.8,
  },
});
