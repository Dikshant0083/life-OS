import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { api } from '@/services/api';
import { useTheme } from '@/theme/useTheme';
import { ui } from '@/theme/styles';
import { durationLabel, formatCurrency, parseLocalDate } from '@/theme/tokens';
import { LoadState } from '@/components/LoadState';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SurfaceCard } from '@/components/SurfaceCard';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const shortDate = (iso: string) => parseLocalDate(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

export default function ReportScreen() {
  const t = useTheme();
  const [weeksAgo, setWeeksAgo] = useState(0);
  const { data, error, refetch } = useQuery({
    queryKey: ['report', weeksAgo],
    queryFn: () => api.getWeekReport(weeksAgo),
    refetchOnMount: 'always',
  });

  const week = data?.week;
  const max = Math.max(1, ...(week?.tasksPerDay ?? []));
  const money = (n: number) => formatCurrency(n, data?.currency);
  const rows = data && week
    ? [
        { label: 'Tasks finished', now: String(week.tasksDone), before: String(data.previous.tasksDone) },
        { label: 'Focus time', now: durationLabel(week.focusMinutes), before: durationLabel(data.previous.focusMinutes) },
        { label: 'Habits ticked', now: String(week.habitTicks), before: String(data.previous.habitTicks) },
        { label: 'Spent', now: money(week.spent), before: money(data.previous.spent) },
        { label: 'Bills paid', now: money(week.billsPaid), before: money(data.previous.billsPaid) },
      ]
    : [];

  return (
    <SafeAreaView style={[ui.safe, { backgroundColor: t.bg }]}>
      <ScrollView contentContainerStyle={[ui.scroll, { paddingBottom: 40 }]}>
        <ScreenHeader title="Your week" />
        <View style={ui.row}>
          <Pressable accessibilityRole="button" accessibilityLabel="Previous week" onPress={() => setWeeksAgo(weeksAgo + 1)} style={styles.arrow}>
            <Ionicons name="chevron-back" size={22} color={t.primary} />
          </Pressable>
          <Text style={{ color: t.text, fontSize: 17, fontWeight: '700' }}>
            {weeksAgo === 0 ? 'This week' : week ? `${shortDate(week.from)} to ${shortDate(week.to)}` : ' '}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Next week"
            disabled={weeksAgo === 0}
            onPress={() => setWeeksAgo(weeksAgo - 1)}
            style={[styles.arrow, weeksAgo === 0 && { opacity: 0.3 }]}
          >
            <Ionicons name="chevron-forward" size={22} color={t.primary} />
          </Pressable>
        </View>

        {!week && <LoadState error={error} onRetry={refetch} />}
        {week && (
          <>
            <SurfaceCard style={{ gap: 12 }}>
              <Text style={[ui.label, { color: t.textMuted }]}>Tasks finished each day</Text>
              <View style={styles.chart}>
                {week.tasksPerDay.map((n, i) => (
                  <View key={DAYS[i]} accessible accessibilityLabel={`${DAYS[i]}: ${n} tasks`} style={styles.column}>
                    <Text style={[ui.small, ui.figure, { color: t.text }]}>{n || ''}</Text>
                    <View style={{ width: 22, height: Math.max(4, (n / max) * 96), borderRadius: 4, backgroundColor: n ? t.primary : t.surfaceElevated }} />
                    <Text style={[ui.small, { color: t.textMuted }]}>{DAYS[i]}</Text>
                  </View>
                ))}
              </View>
            </SurfaceCard>
            <SurfaceCard style={{ paddingVertical: 4 }}>
              {rows.map((r, i) => (
                <View
                  key={r.label}
                  style={[ui.row, styles.stat, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.border }]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[ui.body, { color: t.text }]}>{r.label}</Text>
                    <Text style={[ui.small, { color: t.textMuted }]}>{r.before} the week before</Text>
                  </View>
                  <Text style={[ui.figure, { color: t.text, fontSize: 20 }]}>{r.now}</Text>
                </View>
              ))}
            </SurfaceCard>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  chart: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  column: { flex: 1, alignItems: 'center', gap: 4 },
  stat: { paddingVertical: 12 },
});
