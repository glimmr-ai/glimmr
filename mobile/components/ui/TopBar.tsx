import React, { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { LucideIcon } from 'lucide-react-native';
import { colors, spacing, typography } from '@/lib/theme';
import Heading from './Heading';
import Text from './Text';

type TopBarVariant = 'wordmark' | 'title';

interface IconAction {
  icon: LucideIcon;
  onPress: () => void;
}

interface TopBarProps {
  variant?: TopBarVariant;
  title?: string;
  leftAction?: IconAction;
  rightAction?: IconAction | ReactNode;
  showBorder?: boolean;
}

export default function TopBar({
  variant = 'wordmark',
  title,
  leftAction,
  rightAction,
  showBorder = false,
}: TopBarProps) {
  const isIconAction = (action: IconAction | ReactNode): action is IconAction =>
    !!action && typeof action === 'object' && 'icon' in (action as object);

  return (
    <View style={[styles.container, showBorder && styles.border]}>
      <View style={styles.left}>
        {leftAction && (
          <Pressable onPress={leftAction.onPress} style={styles.iconButton} hitSlop={8}>
            <leftAction.icon size={24} color={colors.deepUmber} />
          </Pressable>
        )}
      </View>

      <View style={styles.center}>
        {variant === 'wordmark' ? (
          <Heading level={4} align="center">Glimmr</Heading>
        ) : (
          <Text variant="bodyMedium" align="center">{title ?? ''}</Text>
        )}
      </View>

      <View style={styles.right}>
        {rightAction && (
          isIconAction(rightAction) ? (
            <Pressable onPress={rightAction.onPress} style={styles.iconButton} hitSlop={8}>
              <rightAction.icon size={24} color={colors.deepUmber} />
            </Pressable>
          ) : (
            rightAction as ReactNode
          )
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
  },
  border: {
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  left: {
    flex: 1,
    alignItems: 'flex-start',
  },
  center: {
    flex: 2,
    alignItems: 'center',
  },
  right: {
    flex: 1,
    alignItems: 'flex-end',
  },
  iconButton: {
    padding: spacing.xs,
  },
});
