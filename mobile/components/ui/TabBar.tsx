import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Shirt, Hand, Sparkles, Scissors, Clock } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, featureAccent, typography } from '@/lib/theme';

export type TabName = 'outfit' | 'henna' | 'nails' | 'hairdo' | 'history';

interface Tab {
  name: TabName;
  label: string;
  Icon: React.ComponentType<{ size: number; color: string; fill?: string }>;
}

const ACTIVE_COLOR = featureAccent.outfit.primary;

const TABS: Tab[] = [
  { name: 'outfit',   label: 'Outfit',   Icon: Shirt    },
  { name: 'henna',    label: 'Henna',    Icon: Hand     },
  { name: 'nails',    label: 'Nails',    Icon: Sparkles },
  { name: 'hairdo',   label: 'Hairdo',   Icon: Scissors },
  { name: 'history',  label: 'History',  Icon: Clock    },
];

interface TabBarProps {
  activeTab: TabName;
  onTabPress: (tab: TabName) => void;
}

export default function TabBar({ activeTab, onTabPress }: TabBarProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.container, { paddingBottom: insets.bottom }]}>
      {TABS.map(({ name, label, Icon }) => {
        const isActive = activeTab === name;
        const color = isActive ? ACTIVE_COLOR : colors.mutedUmber;

        return (
          <Pressable
            key={name}
            onPress={() => onTabPress(name)}
            style={styles.tab}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            accessibilityLabel={label}
          >
            <Icon
              size={24}
              color={color}
              fill={isActive ? color : 'none'}
            />
            {isActive && (
              <Text style={[typography.caption, { color }]}>{label}</Text>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.borderSoft,
    height: 80,
    alignItems: 'center',
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingTop: 8,
  },
});
