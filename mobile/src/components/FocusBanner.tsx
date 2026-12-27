import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppStore } from '@/store/useAppStore';
import { useTheme } from '@/theme/useTheme';

export function FocusBanner() {
  const t = useTheme();
  const focus = useAppStore((s) => s.focus);
  const tick = useAppStore((s) => s.tickFocus);
  const toggle = useAppStore((s) => s.toggleFocusRunning);
  const stop = useAppStore((s) => s.stopFocus);

  useEffect(() => {
    if (!focus.running) return;
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [focus.running, tick]);

  if (!focus.activeTaskId) return null;
  const mins = Math.floor(focus.secondsRemaining / 60);
  const secs = focus.secondsRemaining % 60;
  const clock = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  return (
    <View style={[styles.wrap, { backgroundColor: t.hero }]}>
      <View style={[styles.dot, { backgroundColor: focus.running ? t.accent : t.onHeroMuted }]} />
      <View style={{ flex: 1 }}>
        <Text style={[styles.label, { color: t.onHeroMuted }]}>Focus</Text>
        <Text style={[styles.title, { color: t.onHero }]} numberOfLines={1}>
          {focus.activeTaskTitle}
        </Text>
      </View>
      <Text style={[styles.clock, { color: t.onHero }]}>{clock}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={focus.running ? 'Pause' : 'Resume'}
        onPress={toggle}
        style={[styles.btn, { backgroundColor: t.accent }]}
      >
        <Ionicons name={focus.running ? 'pause' : 'play'} size={20} color={t.onAccent} />
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Stop focus" onPress={stop} style={styles.btn}>
        <Ionicons name="close" size={22} color={t.onHero} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginHorizontal: 16,
    marginBottom: 8,
    borderRadius: 20,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  label: { fontSize: 12.5 },
  title: { fontSize: 15, fontWeight: '700' },
  clock: { fontSize: 20, fontWeight: '700', fontVariant: ['tabular-nums'] },
  btn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
