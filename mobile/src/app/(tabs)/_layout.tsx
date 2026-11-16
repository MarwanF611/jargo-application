import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router/js-tabs';
import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { C, F } from '@/constants/theme';
import { feel } from '@/lib/feedback';

/** Three big tabs with icon + word. No hidden menus. */
export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenListeners={{ tabPress: () => feel.tap() }}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: C.green,
        tabBarInactiveTintColor: C.muted,
        tabBarLabelStyle: { fontFamily: F.bodyBold, fontSize: 14, lineHeight: 18, marginTop: 4 },
        tabBarItemStyle: { paddingVertical: 4 },
        tabBarStyle: {
          height: 84 + insets.bottom,
          paddingTop: 8,
          paddingBottom: insets.bottom + 10,
          borderTopColor: C.line,
          backgroundColor: C.white,
        },
        sceneStyle: { backgroundColor: C.canvas },
        animation: Platform.OS === 'web' ? 'none' : 'shift',
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Start',
          tabBarIcon: ({ color, focused }) => <Ionicons name={focused ? 'home' : 'home-outline'} size={28} color={color as string} />,
        }}
      />
      <Tabs.Screen
        name="lessons"
        options={{
          title: 'Lessen',
          tabBarIcon: ({ color, focused }) => <Ionicons name={focused ? 'book' : 'book-outline'} size={28} color={color as string} />,
        }}
      />
      <Tabs.Screen
        name="progress"
        options={{
          title: 'Resultaten',
          tabBarIcon: ({ color, focused }) => <Ionicons name={focused ? 'trophy' : 'trophy-outline'} size={28} color={color as string} />,
        }}
      />
    </Tabs>
  );
}
