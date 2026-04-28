import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Shirt, PenLine, Hand, Scissors, Clock } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, featureAccent, typography } from '@/lib/theme';

export type TabName = 'outfit' | 'henna' | 'nails' | 'hairdo' | 'history';

interface Tab {
  name: TabName;
  label: string;
  Icon: React.ComponentType<{ size: number; color: string; fill?: string }>;
  accent: string;
}

const TABS: Tab[] = [
  { name: 'outfit',   label: 'Outfit',   Icon: Shirt,    accent: featureAccent.outfit.primary },
  { name: 'henna',    label: 'Henna',    Icon: PenLine,  accent: featureAccent.henna.primary },
  { name: 'nails',    label: 'Nails',    Icon: Hand,     accent: featureAccent.nails.primary },
  { name: 'hairdo',   label: 'Hairdo',   Icon: Scissors, accent: featureAccent.hairdo.primary },
  { name: 'history',  label: 'History',  Icon: Clock,    accent: colors.mutedUmber },
];

interface TabBarProps {
  activeTab: TabName;
  onTabPress: (tab: TabName) => void;
}

export default function TabBar({ activeTab, onTabPress }: TabBarProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.container, { paddingBottom: insets.bottom }]}>
      {TABS.map(({ name, label, Icon, accent }) => {
        const isActive = activeTab === name;
        const color = isActive ? accent : colors.mutedUmber;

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
