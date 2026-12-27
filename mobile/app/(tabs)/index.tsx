import React, { useEffect } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { device } from '../../modules/lifeos-device';
import { api } from '@/services/api';
import { quoteOfTheDay } from '@/services/quotes';
import { useTheme } from '@/theme/useTheme';
import { useAppStore } from '@/store/useAppStore';
import { daysUntil, formatCurrency, localDate, parseLocalDate } from '@/theme/tokens';
import { ui } from '@/theme/styles';
import { BillRow } from '@/components/BillRow';
import { SurfaceCard } from '@/components/SurfaceCard';
import { Pill } from '@/components/Pill';
import { TaskRow } from '@/components/TaskRow';

const TOOLS = [
  { label: 'Plan day', icon: 'sunny-outline', path: '/day' },
  { label: 'Habits', icon: 'repeat-outline', path: '/habits' },
  { label: 'Trips', icon: 'airplane-outline', path: '/groups?kind=trips' },
  { label: 'Split', icon: 'people-outline', path: '/groups?kind=splits' },
  { label: 'Expenses', icon: 'wallet-outline', path: '/expenses' },
  { label: 'Focus', icon: 'timer-outline', path: '/focus' },
  { label: 'Week', icon: 'bar-chart-outline', path: '/report' },
  { label: 'Renewals', icon: 'card-outline', path: '/subscriptions' },
  { label: 'Places', icon: 'location-outline', path: '/places' },
  { label: 'Limits', icon: 'hourglass-outline', path: '/limits' },
] as const;

export default function TodayDashboardScreen() {
  const t = useTheme();
  const qc = useQueryClient();
  const startFocus = useAppStore((s) => s.startFocus);

  const { data, isLoading, isRefetching, refetch, error } = useQuery({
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
  const refresh = () => void Promise.all([refetch(), refetchMoney(), refetchNotifications()]);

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

  const summary = !data
    ? ' '
    : data.totalTodayCount === 0
      ? 'Nothing scheduled today'
      : data.completedTodayCount === data.totalTodayCount
        ? 'All done for today'
        : `${data.completedTodayCount} of ${data.totalTodayCount} tasks done`;
  const overdueIds = new Set(data?.overdueTasks.map((task) => task.id));
  const rows = data ? [...data.overdueTasks, ...data.todayTasks.filter((task) => !overdueIds.has(task.id))] : [];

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
    <SafeAreaView style={[ui.safe, { backgroundColor: t.bg }]} edges={['top']}>
      <ScrollView
        contentContainerStyle={ui.scroll}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refresh} tintColor={t.primary} />}
      >
        <View style={[ui.hero, { backgroundColor: t.hero }]}>
          <View style={ui.row}>
            <Text style={[ui.label, { color: t.onHeroMuted }]}>
              {parseLocalDate(data?.todayDate ?? localDate()).toLocaleDateString('en-IN', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
              })}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={unread ? `Notifications, ${unread} unread` : 'Notifications'}
              onPress={() => router.push('/notifications')}
              style={styles.bell}
            >
              <Ionicons name="notifications-outline" size={24} color={t.onHero} />
              {unread > 0 && <View style={[styles.bellDot, { backgroundColor: t.accent, borderColor: t.hero }]} />}
            </Pressable>
          </View>
          <Text style={[ui.h1, { color: t.onHero }]}>{data?.greeting || 'Welcome to LifeOS'}</Text>
          <Text style={[ui.body, { color: t.onHero, marginTop: 8 }]}>{summary}</Text>
          {data && data.totalTodayCount > 0 && (
            <View style={[styles.track, { backgroundColor: 'rgba(255, 255, 255, 0.22)' }]}>
              <View style={[styles.fill, { backgroundColor: t.accent, width: `${data.completionPercent}%` }]} />
            </View>
          )}
        </View>

        <Text style={[styles.quote, { color: t.textMuted }]}>{quoteOfTheDay()}</Text>

        {isLoading && !data && (
          <SurfaceCard style={{ alignItems: 'center', paddingVertical: 28 }}>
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
            <Pressable accessibilityRole="button" onPress={() => router.push('/assistant')}>
              <SurfaceCard style={styles.brief}>
                <View style={[styles.briefIcon, { backgroundColor: t.accent }]}>
                  <Ionicons name="sparkles" size={18} color={t.onAccent} />
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={[ui.body, { color: t.text }]}>{data.aiDailySuggestion}</Text>
                  <Text style={[ui.label, { color: t.primary }]}>Ask the assistant</Text>
                </View>
              </SurfaceCard>
            </Pressable>

            <Pressable accessibilityRole="button" onPress={() => router.push('/expenses')}>
              <SurfaceCard style={ui.row}>
                <View style={{ flex: 1 }}>
                  <Text style={[ui.label, { color: t.textMuted }]}>Spent this month</Text>
                  <Text style={[ui.figure, { color: t.text, fontSize: 22 }]}>
                    {money ? formatCurrency(money.spent, money.currency) : '–'}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={t.textMuted} />
              </SurfaceCard>
            </Pressable>

            <SurfaceCard style={styles.tools}>
              {TOOLS.map((tool) => (
                <Pressable key={tool.label} accessibilityRole="button" onPress={() => router.push(tool.path)} style={styles.tool}>
                  <View style={[styles.toolIcon, { backgroundColor: t.primarySoft }]}>
                    <Ionicons name={tool.icon} size={22} color={t.primary} />
                  </View>
                  <Text style={[ui.small, { color: t.text, fontWeight: '600' }]}>{tool.label}</Text>
                </Pressable>
              ))}
            </SurfaceCard>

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

            <View style={[ui.row, { marginTop: 8 }]}>
              <Text style={[ui.section, { color: t.text, marginTop: 0 }]}>Your tasks</Text>
              {data.overdueTasks.length > 0 && (
                <Pill label={`${data.overdueTasks.length} overdue`} bg={t.redSoft} color={t.red} />
              )}
            </View>
            <SurfaceCard style={{ paddingVertical: 4 }}>
              {rows.length === 0 ? (
                <View style={styles.emptyBox}>
                  <Ionicons name="checkmark-circle-outline" size={32} color={t.mint} />
                  <Text style={[ui.section, { color: t.text, marginTop: 0 }]}>You are all clear</Text>
                  <Text style={[ui.body, { color: t.textMuted, textAlign: 'center' }]}>
                    Tap + to add a task, or ask the assistant to plan your day.
                  </Text>
                </View>
              ) : (
                rows.map((task, i) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    last={i === rows.length - 1}
                    onComplete={(id) => completeMutation.mutate(id)}
                    onFocus={(tk) => startFocus(tk.id, tk.title, tk.durationMinutes || 25)}
                  />
                ))
              )}
            </SurfaceCard>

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
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  tools: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 4, rowGap: 14 },
  tool: { width: '20%', alignItems: 'center', gap: 6 },
  toolIcon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  trip: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 20, padding: 16 },
  bell: { width: 44, height: 44, margin: -10, alignItems: 'center', justifyContent: 'center' },
  bellDot: { position: 'absolute', top: 9, right: 10, width: 11, height: 11, borderRadius: 6, borderWidth: 2 },
  quote: { fontSize: 16, lineHeight: 23, fontStyle: 'italic', textAlign: 'center', paddingHorizontal: 12, paddingVertical: 4 },
  track: { height: 8, borderRadius: 4, overflow: 'hidden', marginTop: 4 },
  fill: { height: 8, borderRadius: 4 },
  brief: { flexDirection: 'row', gap: 12 },
  briefIcon: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  emptyBox: { alignItems: 'center', paddingVertical: 24, gap: 6 },
});
