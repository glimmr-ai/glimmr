import React from 'react';
import { View } from 'react-native';
import Screen from '@/components/ui/Screen';
import TopBar from '@/components/ui/TopBar';
import Heading from '@/components/ui/Heading';
import Text from '@/components/ui/Text';
import { spacing } from '@/lib/theme';

export default function HennaScreen() {
  return (
    <Screen>
      <TopBar variant="wordmark" />
      <View style={{ flex: 1, justifyContent: 'center', paddingBottom: spacing.xxxl }}>
        <Heading level={1} color="amethyst">Henna designs</Heading>
        <Text variant="body" color="textSecondary">
          Discover intricate patterns for your occasion
        </Text>
      </View>
    </Screen>
  );
}
