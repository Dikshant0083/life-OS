import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { device } from '../../modules/lifeos-device';
import { api } from '@/services/api';
import { nextTask } from '@/services/nextTask';
import { quoteOfTheDay } from '@/services/quotes';
import { useTheme } from '@/theme/useTheme';
import { useAppStore } from '@/store/useAppStore';
import { daysUntil, formatCurrency, localDate, parseLocalDate, timeLabel } from '@/theme/tokens';
import { ui } from '@/theme/styles';
import { BillRow } from '@/components/BillRow';
import { SurfaceCard } from '@/components/SurfaceCard';
import { ProgressRing } from '@/components/ProgressRing';
import { TaskRow } from '@/components/TaskRow';

const TOOLS = [
  { label: 'Plan day', icon: 'sunny-outline', path: '/day' },
  { label: 'Habits', icon: 'repeat-outline', path: '/habits' },
  { label: 'Expenses', icon: 'wallet-outline', path: '/expenses' },
  { label: 'Split', icon: 'people-outline', path: '/groups?kind=splits' },
  { label: 'Trips', icon: 'airplane-outline', path: '/groups?kind=trips' },
  { label: 'Focus', icon: 'timer-outline', path: '/focus' },
  { label: 'Limits', icon: 'hourglass-outline', path: '/limits' },
  { label: 'Places', icon: 'location-outline', path: '/places' },
  { label: 'Week', icon: 'bar-chart-outline', path: '/report' },
  { label: 'Renewals', icon: 'card-outline', path: '/subscriptions' },
] as const;

function Tile({ icon, label, value, onPress }: { icon: 'wallet-outline' | 'card-outline'; label: string; value: string; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={{ flex: 1 }}>
      <SurfaceCard style={{ gap: 6, paddingHorizontal: 14 }}>
        <View style={styles.tileLabel}>
          <Ionicons name={icon} size={17} color={t.primary} />
          <Text style={[ui.small, { flex: 1, color: t.textMuted, fontWeight: '600' }]} numberOfLines={1} adjustsFontSizeToFit>{label}</Text>
        </View>
        <Text style={[ui.figure, { color: t.text, fontSize: 21 }]} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      </SurfaceCard>
    </Pressable>
  );
}

export default function TodayDashboardScreen() {
  const t = useTheme();
  const qc = useQueryClient();
  const focused = useIsFocused();
  const user = useAppStore((s) => s.user);
  const startFocus = useAppStore((s) => s.startFocus);

  const { data, isLoading, refetch, error } = useQuery({
    queryKey: ['dashboard'],
    queryFn: api.getDashboard,
  });

  const month = localDate().slice(0, 7);
  const { data: money, refetch: refetchMoney } = useQuery({
    queryKey: ['expenses', month],
    queryFn: () => api.getExpenses(month),
  });
  // Expo Go gets no push, so this is also how reminders show up while the app is open
  const { data: notifications = [], refetch: refetchNotifications } = useQuery({
    queryKey: ['notifications'],
    queryFn: api.getNotifications,
    refetchInterval: 60_000,
  });
  const { data: groups = [] } = useQuery({ queryKey: ['groups'], queryFn: api.getGroups });
  const nextTrip = groups
    .filter((g) => g.startDate && daysUntil(g.startDate) >= 0)
    .sort((a, b) => a.startDate!.localeCompare(b.startDate!))[0];
  const daysLeft = nextTrip ? daysUntil(nextTrip.startDate!) : 0;
  const unread = notifications.filter((n) => !n.read).length;
  // Only a pull shows the circle: a sleeping server would keep it turning over a day that is already on the screen
  const [pulling, setPulling] = useState(false);
  const refresh = () => {
    setPulling(true);
    void Promise.all([refetch(), refetchMoney(), refetchNotifications()]).finally(() => setPulling(false));
  };

  const completeMutation = useMutation({
    mutationFn: (id: string) => api.completeTask(id, 0),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      qc.invalidateQueries({ queryKey: ['tasks'] });
    },
  });

  const payBillMutation = useMutation({
    mutationFn: (id: string) => api.markBillPaid(id),
    onSuccess: () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      qc.invalidateQueries({ queryKey: ['bills'] });
    },
  });

  const overdueIds = new Set(data?.overdueTasks.map((task) => task.id));
  const rows = data ? [...data.overdueTasks, ...data.todayTasks.filter((task) => !overdueIds.has(task.id))] : [];

  const next = nextTask(rows);
  const nextDue = next?.dueAt ? new Date(next.dueAt) : null;
  const nextIsLate = nextDue !== null && nextDue < new Date();

  const bills = data ? [...data.dueTodayBills, ...data.upcomingBills] : [];
  const billsThisWeek =
    bills.length === 0
      ? 'None'
      : bills.every((b) => b.currency === bills[0].currency)
        ? formatCurrency(bills.reduce((sum, b) => sum + b.amount, 0), bills[0].currency)
        : `${bills.length} bills`;

  // From the phone's clock: the greeting saved from the last visit can be hours old
  const hour = new Date().getHours();
  const greeting = `Good ${hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'}${user ? `,\n${user.fullName.split(' ')[0]}` : ''}`;

  useEffect(() => {
    if (!data) return;
    const open = rows.filter((task) => task.status === 'PENDING');
    const bills = data.dueTodayBills.length;
    device?.setWidget(
      JSON.stringify({
        date: localDate(),
        title: open.length === 0 ? 'All done for today' : `${open.length} ${open.length === 1 ? 'task' : 'tasks'} today`,
        lines: open.slice(0, 5).map((task) => `• ${task.title}`),
        footer: bills === 0 ? '' : bills === 1 ? '1 bill to pay' : `${bills} bills to pay`,
      }),
    );
  }, [data]);

  return (
    <SafeAreaView style={[ui.safe, { backgroundColor: t.hero }]} edges={['top']}>
      {focused && <StatusBar style="light" />}
      <ScrollView
        style={{ backgroundColor: t.bg }}
        refreshControl={<RefreshControl refreshing={pulling} onRefresh={refresh} tintColor={t.primary} />}
      >
        <View style={[styles.header, { backgroundColor: t.hero }]}>
          <View style={ui.row}>
            <Text style={[ui.label, { flex: 1, color: t.onHeroMuted }]}>
              {parseLocalDate(localDate()).toLocaleDateString('en-IN', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
              })}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Ask the assistant"
              onPress={() => router.push('/assistant')}
              style={styles.headerButton}
            >
              <Ionicons name="sparkles" size={20} color={t.accent} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={unread ? `Notifications, ${unread} unread` : 'Notifications'}
              onPress={() => router.push('/notifications')}
              style={styles.headerButton}
            >
              <Ionicons name="notifications-outline" size={22} color={t.onHero} />
              {unread > 0 && <View style={[styles.bellDot, { backgroundColor: t.accent, borderColor: t.hero }]} />}
            </Pressable>
          </View>
          <View style={ui.row}>
            <Text style={[ui.h1, { flex: 1, color: t.onHero }]}>{greeting}</Text>
            {data && data.totalTodayCount > 0 && (
              <View accessible accessibilityLabel={`${data.completedTodayCount} of ${data.totalTodayCount} tasks done`}>
                <ProgressRing percent={data.completionPercent} color={t.accent} track="rgba(255, 255, 255, 0.22)">
                  <Text maxFontSizeMultiplier={1.1} style={[styles.ringCount, { color: t.onHero }]}>
                    {data.completedTodayCount} of {data.totalTodayCount}
                  </Text>
                  <Text maxFontSizeMultiplier={1.1} style={{ color: t.onHeroMuted, fontSize: 12 }}>done</Text>
                </ProgressRing>
              </View>
            )}
          </View>
        </View>

        <View style={[ui.scroll, styles.content]}>
          {isLoading && !data && (
            <SurfaceCard style={[styles.next, { justifyContent: 'center' }]}>
              <ActivityIndicator color={t.primary} />
            </SurfaceCard>
          )}

          {error && !data && (
            <SurfaceCard style={{ backgroundColor: t.redSoft }}>
              <Text style={[ui.label, { color: t.red }]}>Could not load your day. {error.message}</Text>
              <Pressable accessibilityRole="button" onPress={() => refetch()} style={ui.button}>
                <Text style={[ui.buttonText, { color: t.red }]}>Try again</Text>
              </Pressable>
            </SurfaceCard>
          )}

          {data && (
            <>
              <SurfaceCard style={styles.next}>
                {next ? (
                  <>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={[ui.label, { color: nextIsLate ? t.red : t.primary }]}>
                        {nextIsLate ? 'Overdue' : nextDue ? `Next, at ${timeLabel(nextDue)}` : 'Next'}
                      </Text>
                      <Text style={[ui.section, { color: t.text, marginTop: 0 }]} numberOfLines={2}>{next.title}</Text>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Focus on ${next.title}`}
                      onPress={() => startFocus(next.id, next.title, next.durationMinutes || 25)}
                      style={[styles.focus, { backgroundColor: t.accent }]}
                    >
                      <Ionicons name="timer-outline" size={18} color={t.onAccent} />
                      <Text style={{ color: t.onAccent, fontSize: 15, fontWeight: '700' }}>Focus</Text>
                    </Pressable>
                  </>
                ) : (
                  <>
                    <Ionicons name="checkmark-circle-outline" size={32} color={t.mint} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={[ui.section, { color: t.text, marginTop: 0 }]}>
                        {rows.length > 0 ? 'All done for today' : 'You are all clear'}
                      </Text>
                      <Text style={[ui.small, { color: t.textMuted }]}>
                        Tap + to add a task, or ask the assistant to plan your day.
                      </Text>
                    </View>
                  </>
                )}
              </SurfaceCard>

              <View style={styles.tiles}>
                <Tile
                  icon="wallet-outline"
                  label="Spent this month"
                  value={money ? formatCurrency(Math.round(money.spent), money.currency) : '–'}
                  onPress={() => router.push('/expenses')}
                />
                <Tile icon="card-outline" label="Bills this week" value={billsThisWeek} onPress={() => router.push('/(tabs)/bills')} />
              </View>

              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tools} contentContainerStyle={styles.toolsRow}>
                {TOOLS.map((tool) => (
                  <Pressable key={tool.label} accessibilityRole="button" onPress={() => router.push(tool.path)} style={styles.tool}>
                    <View style={[styles.toolIcon, { backgroundColor: t.primarySoft }]}>
                      <Ionicons name={tool.icon} size={23} color={t.primary} />
                    </View>
                    <Text style={[ui.small, { color: t.text, fontWeight: '600' }]} numberOfLines={1}>{tool.label}</Text>
                  </Pressable>
                ))}
              </ScrollView>

              {nextTrip && (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.push({ pathname: '/group/[id]', params: { id: nextTrip.id } })}
                >
                  <View style={[styles.trip, { backgroundColor: t.accent }]}>
                    <Ionicons name="airplane" size={24} color={t.onAccent} />
                    <Text style={{ flex: 1, color: t.onAccent, fontSize: 16, fontWeight: '700' }}>
                      {daysLeft === 0
                        ? `Today is the day! Have an amazing trip to ${nextTrip.destination || nextTrip.name}`
                        : `${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left. ${nextTrip.destination || nextTrip.name} is calling you!`}
                    </Text>
                  </View>
                </Pressable>
              )}

              {data.dueTodayBills.length > 0 && <Text style={[ui.section, { color: t.text }]}>Bills due today</Text>}
              {data.dueTodayBills.map((bill) => (
                <BillRow key={bill.id} bill={bill} onPay={() => payBillMutation.mutate(bill.id)} />
              ))}

              {rows.length > 0 && (
                <>
                  <View style={[ui.row, { marginTop: 8 }]}>
                    <Text style={[ui.section, { color: t.text, marginTop: 0 }]}>Today</Text>
                    {data.overdueTasks.length > 0 && (
                      <Text style={[ui.label, { color: t.red }]}>{data.overdueTasks.length} overdue</Text>
                    )}
                  </View>
                  <SurfaceCard style={{ paddingVertical: 4 }}>
                    {rows.map((task, i) => (
                      <TaskRow
                        key={task.id}
                        task={task}
                        last={i === rows.length - 1}
                        onComplete={(id) => completeMutation.mutate(id)}
                        onFocus={(tk) => startFocus(tk.id, tk.title, tk.durationMinutes || 25)}
                      />
                    ))}
                  </SurfaceCard>
                </>
              )}

              <Text style={[ui.section, { color: t.text }]}>Coming up</Text>
              <Text style={[ui.body, { color: t.textMuted, marginTop: -8 }]}>
                {data.tomorrowTaskCount === 1 ? '1 task' : `${data.tomorrowTaskCount} tasks`} tomorrow
                {data.upcomingBills.length === 0 ? ', no bills in the next 7 days' : ''}
              </Text>
              {data.upcomingBills.slice(0, 3).map((bill) => (
                <BillRow key={bill.id} bill={bill} onPress={() => router.push('/(tabs)/bills')} />
              ))}
            </>
          )}

          <Text style={[styles.quote, { color: t.textMuted }]}>{quoteOfTheDay()}</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 58, gap: 12, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  headerButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
  },
  bellDot: { position: 'absolute', top: 9, right: 10, width: 11, height: 11, borderRadius: 6, borderWidth: 2 },
  ringCount: { fontSize: 14, fontWeight: '700' },
  content: { paddingTop: 0, marginTop: -40 },
  next: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 80,
    borderRadius: 22,
    elevation: 4,
    shadowColor: '#0F3F91',
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
  },
  focus: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 44, paddingHorizontal: 16, borderRadius: 22 },
  tiles: { flexDirection: 'row', gap: 12 },
  tileLabel: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  // Runs to the edges of the screen, so a cut-off shortcut shows that the row slides
  tools: { marginHorizontal: -18, flexGrow: 0 },
  toolsRow: { paddingHorizontal: 14 },
  tool: { width: 64, alignItems: 'center', gap: 6 },
  toolIcon: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  trip: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 20, padding: 16 },
  quote: { fontSize: 16, lineHeight: 23, fontStyle: 'italic', textAlign: 'center', paddingHorizontal: 12, paddingVertical: 4 },
});
