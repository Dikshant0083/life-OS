import React, { useEffect } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { api } from '@/services/api';
import { useTheme } from '@/theme/useTheme';
import { ui } from '@/theme/styles';
import { dayLabel, localDate, timeLabel } from '@/theme/tokens';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SurfaceCard } from '@/components/SurfaceCard';

const KINDS = {
  TASK_REMINDER: { icon: 'checkbox-outline', path: '/(tabs)/tasks' },
  BILL_REMINDER: { icon: 'card-outline', path: '/(tabs)/bills' },
  MORNING_BRIEFING: { icon: 'sunny-outline', path: '/(tabs)' },
  TRIP_ALERT: { icon: 'airplane-outline', path: '/groups?kind=trips' },
} as const;

export default function NotificationsScreen() {
  const t = useTheme();
  const qc = useQueryClient();
  const { data, error, refetch } = useQuery({ queryKey: ['notifications'], queryFn: api.getNotifications });
  const hasUnread = Boolean(data?.some((n) => !n.read));

  // Seen counts as read, but new ones stay highlighted until the screen closes
  useEffect(() => {
    if (hasUnread) api.markNotificationsRead().catch(() => {}); // they simply stay unread
  }, [hasUnread]);
  useEffect(() => () => void qc.invalidateQueries({ queryKey: ['notifications'] }), [qc]);

  return (
    <SafeAreaView style={[ui.safe, { backgroundColor: t.bg }]}>
      <ScrollView contentContainerStyle={ui.scroll}>
        <ScreenHeader title="Notifications" />

        {!data && !error && <ActivityIndicator color={t.primary} />}
        {!data && error && (
          <SurfaceCard style={{ backgroundColor: t.redSoft }}>
            <Text style={[ui.label, { color: t.red }]}>Could not load notifications. {error.message}</Text>
            <Pressable accessibilityRole="button" onPress={() => refetch()} style={ui.button}>
              <Text style={[ui.buttonText, { color: t.red }]}>Try again</Text>
            </Pressable>
          </SurfaceCard>
        )}
        {data?.length === 0 && (
          <SurfaceCard>
            <Text style={[ui.body, { color: t.textMuted, textAlign: 'center', paddingVertical: 20 }]}>
              Nothing yet. Task and bill reminders will show up here.
            </Text>
          </SurfaceCard>
        )}

        {data?.map((n) => {
          const at = new Date(n.createdAt);
          const kind = KINDS[n.notificationType];
          return (
            <Pressable key={n.id} accessibilityRole="button" onPress={() => router.dismissTo(kind.path)}>
              <SurfaceCard style={[styles.card, !n.read && { backgroundColor: t.primarySoft }]}>
                <Ionicons name={kind.icon} size={22} color={t.primary} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ color: t.text, fontSize: 16, fontWeight: '700' }}>{n.title}</Text>
                  <Text style={[ui.body, { color: t.text }]}>{n.body}</Text>
                  <Text style={[ui.small, { color: t.textMuted }]}>
                    {dayLabel(localDate(at))}, {timeLabel(at)}
                  </Text>
                </View>
              </SurfaceCard>
            </Pressable>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', gap: 12 },
});
