import React, { ReactNode } from 'react';
import { Text, StyleSheet } from 'react-native';
import { colors, typography } from '@/lib/theme';

type HeadingLevel = 1 | 2 | 3 | 4;
type ColorKey = keyof typeof colors;
type Align = 'left' | 'center' | 'right';

const levelStyles = {
  1: typography.h1,
  2: typography.h2,
  3: typography.h3,
  4: typography.h4,
} as const;

interface HeadingProps {
  level: HeadingLevel;
  children: ReactNode;
  color?: ColorKey;
  align?: Align;
}

export default function Heading({
  level,
  children,
  color = 'deepUmber',
  align = 'left',
}: HeadingProps) {
  return (
    <Text
      style={[
        levelStyles[level],
        { color: colors[color], textAlign: align },
      ]}
    >
      {children}
    </Text>
  );
}
