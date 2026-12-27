import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Redirect, Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useTheme } from '@/theme/useTheme';
import { useAppStore } from '@/store/useAppStore';
import { FocusBanner } from '@/components/FocusBanner';

export default function TabsLayout() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const tabBarHeight = 72 + insets.bottom; // clears the phone's own navigation bar
  const setQuickCaptureOpen = useAppStore((s) => s.setQuickCaptureOpen);
  const user = useAppStore((s) => s.user);
  const hydrated = useAppStore((s) => s.hydrated);

  if (!hydrated) return null;
  if (!user) return <Redirect href="/welcome" />; // signed out, or the session expired

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: t.primary,
          tabBarInactiveTintColor: t.textMuted,
          tabBarStyle: {
            backgroundColor: t.surface,
            borderTopColor: t.border,
            height: tabBarHeight,
            paddingBottom: insets.bottom + 8,
            paddingTop: 6,
          },
          tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: 'Home',
            tabBarIcon: ({ color, size }) => <Ionicons name="home-outline" size={size - 2} color={color as string} />,
          }}
        />
        <Tabs.Screen
          name="tasks"
          options={{
            title: 'Tasks',
            tabBarIcon: ({ color, size }) => <Ionicons name="checkbox-outline" size={size - 2} color={color as string} />,
          }}
        />
        <Tabs.Screen
          name="calendar"
          options={{
            title: 'Calendar',
            tabBarIcon: ({ color, size }) => <Ionicons name="calendar-outline" size={size - 2} color={color as string} />,
          }}
        />
        <Tabs.Screen
          name="bills"
          options={{
            title: 'Bills',
            tabBarIcon: ({ color, size }) => <Ionicons name="card-outline" size={size - 2} color={color as string} />,
          }}
        />
        <Tabs.Screen
          name="profile"
          options={{
            title: 'Profile',
            tabBarIcon: ({ color, size }) => <Ionicons name="person-outline" size={size - 2} color={color as string} />,
          }}
        />
      </Tabs>

      {/* Active Focus Timer Banner */}
      <View style={[styles.bannerAnchor, { bottom: tabBarHeight + 8 }]} pointerEvents="box-none">
        <FocusBanner />
      </View>

      {/* Persistent Global Quick Capture FAB */}
      <Pressable
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          setQuickCaptureOpen(true);
        }}
        accessibilityRole="button"
        accessibilityLabel="Add something"
        style={[styles.fab, { backgroundColor: t.accent, bottom: tabBarHeight + 14 }]}
      >
        <Ionicons name="add" size={32} color={t.onAccent} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bannerAnchor: {
    position: 'absolute',
    left: 0,
    right: 78,
  },
  fab: {
    position: 'absolute',
    right: 18,
    width: 60,
    height: 60,
    borderRadius: 30,
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    alignItems: 'center',
    justifyContent: 'center',
  },
});
