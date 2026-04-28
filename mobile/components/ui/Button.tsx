import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { LucideIcon } from 'lucide-react-native';
import { colors, featureAccent, FeatureType, radius, spacing, typography } from '@/lib/theme';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'destructive';
type ButtonSize = 'large' | 'medium' | 'small';

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  feature?: FeatureType;
  size?: ButtonSize;
  loading?: boolean;
  disabled?: boolean;
  iconLeft?: LucideIcon;
  iconRight?: LucideIcon;
  fullWidth?: boolean;
}

export default function Button({
  label,
  onPress,
  variant = 'primary',
  feature,
  size = 'large',
  loading = false,
  disabled = false,
  iconLeft: IconLeft,
  iconRight: IconRight,
  fullWidth = true,
}: ButtonProps) {
  if (__DEV__ && label === label.toUpperCase() && label.length > 1) {
    console.warn(`[Button] Label "${label}" appears to be all-caps. Use sentence case.`);
  }

  const accentPrimary = feature ? featureAccent[feature].primary : colors.terracotta;

  const containerStyle = [
    styles.base,
    sizeStyles[size],
    variantContainer(variant, accentPrimary),
    fullWidth && styles.fullWidth,
    (disabled || loading) && styles.disabled,
  ];

  const iconSize = size === 'large' ? 20 : size === 'medium' ? 18 : 16;
  const textColor = getTextColor(variant, accentPrimary);

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [containerStyle, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      {loading ? (
        <ActivityIndicator
          color={variant === 'primary' ? colors.textInverse : accentPrimary}
          size="small"
        />
      ) : (
        <View style={styles.row}>
          {IconLeft && (
            <IconLeft size={iconSize} color={textColor} style={styles.iconLeft} />
          )}
          <Text style={[labelStyle(size), { color: textColor }]}>{label}</Text>
          {IconRight && (
            <IconRight size={iconSize} color={textColor} style={styles.iconRight} />
          )}
        </View>
      )}
    </Pressable>
  );
}

function variantContainer(variant: ButtonVariant, accent: string) {
  switch (variant) {
    case 'primary':
      return { backgroundColor: accent, borderWidth: 0 };
    case 'secondary':
      return { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: accent };
    case 'ghost':
      return { backgroundColor: 'transparent', borderWidth: 0 };
    case 'destructive':
      return { backgroundColor: 'transparent', borderWidth: 0 };
  }
}

function getTextColor(variant: ButtonVariant, accent: string): string {
  switch (variant) {
    case 'primary':
      return colors.textInverse;
    case 'secondary':
      return accent;
    case 'ghost':
      return accent;
    case 'destructive':
      return colors.dangerMuted;
  }
}

function labelStyle(size: ButtonSize) {
  if (size === 'small') return typography.buttonSmall;
  return typography.button;
}

const sizeStyles: Record<ButtonSize, object> = {
  large: {
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.lg,
  },
  medium: {
    paddingVertical: spacing.sm + 4,
    paddingHorizontal: spacing.md,
    borderRadius: radius.lg,
  },
  small: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.lg,
  },
};

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullWidth: {
    alignSelf: 'stretch',
  },
  pressed: {
    opacity: 0.8,
  },
  disabled: {
    opacity: 0.5,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconLeft: {
    marginRight: spacing.sm,
  },
  iconRight: {
    marginLeft: spacing.sm,
  },
});
