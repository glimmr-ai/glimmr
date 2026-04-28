import React from 'react';
import { ActionSheetIOS, Alert, Image, Platform, Pressable, StyleSheet, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { Camera } from 'lucide-react-native';
import { colors, featureAccent, FeatureType, radius, spacing } from '@/lib/theme';
import Text from './Text';

interface PhotoUploadAreaProps {
  onPhotoSelected: (uri: string) => void;
  feature?: FeatureType;
  helperText?: string;
  compact?: boolean;
  selectedUri?: string;
}

export default function PhotoUploadArea({
  onPhotoSelected,
  feature,
  helperText,
  compact = false,
  selectedUri,
}: PhotoUploadAreaProps) {
  const accent = feature ? featureAccent[feature].primary : colors.roseSand;
  const borderColor = `${accent}99`; // ~60% opacity

  async function processAndReturn(result: ImagePicker.ImagePickerResult) {
    if (result.canceled || !result.assets[0]) return;
    const uri = result.assets[0].uri;
    const manipulated = await ImageManipulator.manipulateAsync(
      uri,
      [{ resize: { width: 1024 } }],
      { compress: 0.85, format: ImageManipulator.SaveFormat.JPEG }
    );
    onPhotoSelected(manipulated.uri);
  }

  async function openCamera() {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Camera access is required to take a photo.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: 'images',
      quality: 0.85,
    });
    await processAndReturn(result);
  }

  async function openLibrary() {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Photo library access is required.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: 'images',
      quality: 0.85,
    });
    await processAndReturn(result);
  }

  function handlePress() {
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options: ['Cancel', 'Take a photo', 'Choose from library'],
          cancelButtonIndex: 0,
        },
        (index) => {
          if (index === 1) openCamera();
          if (index === 2) openLibrary();
        }
      );
    } else {
      Alert.alert('Add a photo', undefined, [
        { text: 'Take a photo', onPress: openCamera },
        { text: 'Choose from library', onPress: openLibrary },
        { text: 'Cancel', style: 'cancel' },
      ]);
    }
  }

  if (selectedUri) {
    return (
      <Pressable
        onPress={handlePress}
        style={[styles.base, compact && styles.compact, { borderColor }]}
      >
        <Image source={{ uri: selectedUri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
        <View style={styles.changeOverlay}>
          <Text variant="bodySmallMedium" color="textInverse">Change</Text>
        </View>
      </Pressable>
    );
  }

  if (compact) {
    return (
      <Pressable
        onPress={handlePress}
        style={[styles.base, styles.compact, styles.row, { borderColor }]}
      >
        <Camera size={20} color={accent} />
        <View style={styles.compactText}>
          <Text variant="bodyMedium">Tap to add a photo</Text>
          {helperText && <Text variant="bodySmall" color="textMuted">{helperText}</Text>}
        </View>
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={handlePress}
      style={[styles.base, styles.default, { borderColor }]}
    >
      <Camera size={32} color={accent} />
      <View style={styles.defaultText}>
        <Text variant="bodyMedium" align="center">Tap to add a photo</Text>
        {helperText && (
          <Text variant="bodySmall" color="textMuted" align="center">{helperText}</Text>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderRadius: radius.xxl,
    overflow: 'hidden',
  },
  default: {
    minHeight: 200,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    padding: spacing.lg,
  },
  compact: {
    minHeight: 80,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  compactText: {
    flex: 1,
  },
  defaultText: {
    gap: spacing.xs,
    alignItems: 'center',
  },
  changeOverlay: {
    position: 'absolute',
    bottom: spacing.sm,
    right: spacing.sm,
    backgroundColor: 'rgba(45,27,14,0.6)',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
  },
});
