import React from 'react';
import { ActionSheetIOS, Alert, Image, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { Camera, X } from 'lucide-react-native';
import { colors, featureAccent, FeatureType, radius, spacing } from '@/lib/theme';
import Text from './Text';

interface MultiPhotoUploadAreaProps {
  photos: string[];
  onChange: (next: string[]) => void;
  maxPhotos: number;
  feature?: FeatureType;
  helperText?: string;
  label?: string;
}

export default function MultiPhotoUploadArea({
  photos,
  onChange,
  maxPhotos,
  feature,
  helperText,
  label,
}: MultiPhotoUploadAreaProps) {
  const accent = feature ? featureAccent[feature].primary : colors.roseSand;
  const borderColor = `${accent}99`;
  const canAdd = photos.length < maxPhotos;

  async function processAndAdd(result: ImagePicker.ImagePickerResult) {
    if (result.canceled || !result.assets[0]) return;
    const uri = result.assets[0].uri;
    const manipulated = await ImageManipulator.manipulateAsync(
      uri,
      [{ resize: { width: 1024 } }],
      { compress: 0.85, format: ImageManipulator.SaveFormat.JPEG }
    );
    onChange([...photos, manipulated.uri]);
  }

  async function openCamera() {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Camera access is required to take a photo.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ mediaTypes: 'images', quality: 0.85 });
    await processAndAdd(result);
  }

  async function openLibrary() {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Photo library access is required.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: 'images', quality: 0.85 });
    await processAndAdd(result);
  }

  function handleAddPress() {
    if (!canAdd) return;
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        { options: ['Cancel', 'Take a photo', 'Choose from library'], cancelButtonIndex: 0 },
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

  function removeAt(index: number) {
    onChange(photos.filter((_, i) => i !== index));
  }

  return (
    <View style={s.container}>
      {label && (
        <View style={s.labelRow}>
          <Text variant="label" color="softUmber">{label}</Text>
          <Text variant="caption" color="textMuted">{photos.length}/{maxPhotos}</Text>
        </View>
      )}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.row}>
        {photos.map((uri, i) => (
          <View key={`${uri}-${i}`} style={s.thumbWrap}>
            <Image source={{ uri }} style={s.thumb} />
            <Pressable
              onPress={() => removeAt(i)}
              hitSlop={6}
              style={s.removeBtn}
              accessibilityLabel="Remove photo"
            >
              <X size={14} color={colors.textInverse} />
            </Pressable>
          </View>
        ))}
        {canAdd && (
          <Pressable onPress={handleAddPress} style={[s.addTile, { borderColor }]}>
            <Camera size={24} color={accent} />
            {helperText && photos.length === 0 ? (
              <Text variant="caption" color="textMuted" align="center">{helperText}</Text>
            ) : null}
          </Pressable>
        )}
      </ScrollView>
    </View>
  );
}

const THUMB = 96;

const s = StyleSheet.create({
  container: {
    gap: spacing.sm,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  thumbWrap: {
    width: THUMB,
    height: THUMB,
    borderRadius: radius.md,
    overflow: 'visible',
    position: 'relative',
  },
  thumb: {
    width: THUMB,
    height: THUMB,
    borderRadius: radius.md,
    backgroundColor: colors.warmBeige,
  },
  removeBtn: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 22,
    height: 22,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(45,27,14,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addTile: {
    width: THUMB,
    height: THUMB,
    borderRadius: radius.md,
    borderWidth: 2,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.xs,
  },
});
