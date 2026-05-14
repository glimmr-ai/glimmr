import React, { ReactNode } from 'react';
import { Text as RNText } from 'react-native';
import { colors, typography } from '@/lib/theme';

type TextVariant = 'body' | 'bodyMedium' | 'bodySmall' | 'bodySmallMedium' | 'label' | 'caption';
type ColorKey = keyof typeof colors;
type Align = 'left' | 'center' | 'right';

interface TextProps {
  variant?: TextVariant;
  children: ReactNode;
  color?: ColorKey;
  align?: Align;
  numberOfLines?: number;
}

export default function Text({
  variant = 'body',
  children,
  color = 'textPrimary',
  align = 'left',
  numberOfLines,
}: TextProps) {
  return (
    <RNText
      style={[
        typography[variant],
        { color: colors[color], textAlign: align },
      ]}
      numberOfLines={numberOfLines}
    >
      {children}
    </RNText>
  );
}
