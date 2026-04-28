import React from 'react';
import { View } from 'react-native';
import Screen from '@/components/ui/Screen';
import TopBar from '@/components/ui/TopBar';
import Heading from '@/components/ui/Heading';
import Text from '@/components/ui/Text';
import { spacing } from '@/lib/theme';

export default function HistoryScreen() {
  return (
    <Screen>
      <TopBar variant="title" title="History" />
      <View style={{ flex: 1, justifyContent: 'center', paddingBottom: spacing.xxxl }}>
        <Heading level={2}>Your looks</Heading>
        <Text variant="body" color="textSecondary">
          Results saved on this device. Create an account to access them anywhere.
        </Text>
      </View>
    </Screen>
  );
}
