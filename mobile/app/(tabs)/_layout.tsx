import React from 'react';
import { Tabs } from 'expo-router';
import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import TabBar, { TabName } from '@/components/ui/TabBar';

function GlimmrTabBar({ state, navigation }: BottomTabBarProps) {
  const activeTab = state.routes[state.index].name as TabName;

  function handleTabPress(tab: TabName) {
    const targetRoute = state.routes.find((r) => r.name === tab);
    if (!targetRoute) return;

    const event = navigation.emit({
      type: 'tabPress',
      target: targetRoute.key,
      canPreventDefault: true,
    });

    if (!event.defaultPrevented) {
      navigation.navigate(tab);
    }
  }

  return <TabBar activeTab={activeTab} onTabPress={handleTabPress} />;
}

export default function TabLayout() {
  return (
    <Tabs
      tabBar={(props) => <GlimmrTabBar {...props} />}
      screenOptions={{ headerShown: false }}
      initialRouteName="outfit"
    >
      <Tabs.Screen name="outfit" />
      <Tabs.Screen name="henna" />
      <Tabs.Screen name="nails" />
      <Tabs.Screen name="hairdo" />
      <Tabs.Screen name="history" />
    </Tabs>
  );
}
