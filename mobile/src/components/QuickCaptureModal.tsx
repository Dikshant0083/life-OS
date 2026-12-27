import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { device } from '../../modules/lifeos-device';
import { useAppStore } from '@/store/useAppStore';
import { useTheme } from '@/theme/useTheme';
import { ui } from '@/theme/styles';
import { Sheet } from '@/components/Sheet';

const ACTIONS = [
  ...(device ? [{ path: '/assistant', icon: 'mic', title: 'Speak', sub: 'In English or Hinglish' } as const] : []),
  { path: '/(tabs)/tasks', icon: 'checkmark-done', title: 'New task', sub: 'With a reminder, once or repeating' },
  { path: '/(tabs)/bills', icon: 'receipt-outline', title: 'New bill', sub: 'Track the amount and due date' },
  { path: '/expenses', icon: 'wallet-outline', title: 'New expense', sub: 'Money you spent or received' },
  { path: '/assistant', icon: 'sparkles', title: 'Ask the assistant', sub: 'Say it in your own words' },
] as const;

export function QuickCaptureModal() {
  const t = useTheme();
  const open = useAppStore((s) => s.quickCaptureOpen);
  const setOpen = useAppStore((s) => s.setQuickCaptureOpen);

  const navigate = ({ path, title }: (typeof ACTIONS)[number]) => {
    Haptics.selectionAsync();
    setOpen(false);
    // A new value each time, so the screen opens its form again
    if (title === 'Speak') router.push({ pathname: '/assistant', params: { listen: String(Date.now()) } });
    else if (path === '/assistant') router.push(path);
    else router.push({ pathname: path, params: { add: String(Date.now()) } });
  };

  return (
    <Sheet visible={open} title="Add something" onClose={() => setOpen(false)}>
      {ACTIONS.map((a) => (
        <Pressable
          key={a.title}
          accessibilityRole="button"
          onPress={() => navigate(a)}
          style={[styles.action, { backgroundColor: t.surfaceElevated }]}
        >
          <View style={[styles.icon, { backgroundColor: t.accent }]}>
            <Ionicons name={a.icon} size={20} color={t.onAccent} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: t.text, fontSize: 16, fontWeight: '700' }}>{a.title}</Text>
            <Text style={[ui.small, { color: t.textMuted }]}>{a.sub}</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={t.textMuted} />
        </Pressable>
      ))}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  action: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 18 },
  icon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
