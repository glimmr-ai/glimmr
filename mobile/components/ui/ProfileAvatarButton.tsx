import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useFocusEffect } from 'expo-router';
import Text from './Text';
import { colors, radius, spacing } from '@/lib/theme';

export default function ProfileAvatarButton() {
  const [initial, setInitial] = useState('G');

  useFocusEffect(
    useCallback(() => {
      AsyncStorage.getItem('glimmr_user').then(raw => {
        if (raw) {
          try {
            const u = JSON.parse(raw);
            setInitial(u.name?.[0]?.toUpperCase() ?? 'G');
          } catch {
            setInitial('G');
          }
        } else {
          setInitial('G');
        }
      });
    }, [])
  );

  return (
    <Pressable onPress={() => router.push('/profile')} hitSlop={8}>
      <View style={s.avatar}>
        <Text variant="caption" color="textInverse">{initial}</Text>
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  avatar: {
    width: spacing.xl,
    height: spacing.xl,
    borderRadius: radius.pill,
    backgroundColor: colors.deepUmber,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
