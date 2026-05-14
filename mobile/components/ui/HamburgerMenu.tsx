import React from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { ChevronRight, LucideIcon, Sparkles, X } from 'lucide-react-native';
import Heading from './Heading';
import Text from './Text';
import { colors, radius, spacing } from '@/lib/theme';

interface HamburgerMenuProps {
  visible: boolean;
  onClose: () => void;
}

interface MenuItemDef {
  icon: LucideIcon;
  label: string;
  description?: string;
  onPress: () => void;
}

export default function HamburgerMenu({ visible, onClose }: HamburgerMenuProps) {
  function go(path: string) {
    onClose();
    router.push(path as never);
  }

  const items: MenuItemDef[] = [
    {
      icon: Sparkles,
      label: 'Choose your style',
      description: 'Pick or update your cultural & style preferences',
      onPress: () => go('/onboarding'),
    },
  ];

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={s.root}>
        <View style={s.header}>
          <Heading level={3}>Menu</Heading>
          <Pressable onPress={onClose} hitSlop={8} style={s.close}>
            <X size={22} color={colors.deepUmber} />
          </Pressable>
        </View>

        <View style={s.list}>
          {items.map((item, i) => (
            <MenuItem key={i} {...item} />
          ))}
        </View>
      </View>
    </Modal>
  );
}

function MenuItem({ icon: Icon, label, description, onPress }: MenuItemDef) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.item, pressed && s.itemPressed]}>
      <View style={s.itemIcon}>
        <Icon size={22} color={colors.terracotta} />
      </View>
      <View style={s.itemBody}>
        <Text variant="bodyMedium">{label}</Text>
        {description ? (
          <Text variant="caption" color="textSecondary">{description}</Text>
        ) : null}
      </View>
      <ChevronRight size={18} color={colors.textMuted} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  close: {
    width: 32,
    alignItems: 'flex-end',
  },
  list: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    gap: spacing.sm,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  itemPressed: {
    opacity: 0.85,
  },
  itemIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.warmBeige,
  },
  itemBody: {
    flex: 1,
    gap: 2,
  },
});
