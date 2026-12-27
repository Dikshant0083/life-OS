import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/services/api';
import { useTheme } from '@/theme/useTheme';
import { ui } from '@/theme/styles';
import { dayLabel, enumLabel, localDate, timeLabel } from '@/theme/tokens';
import { BillRow } from '@/components/BillRow';
import { MonthCalendar } from '@/components/MonthCalendar';
import { Pill } from '@/components/Pill';
import { SurfaceCard } from '@/components/SurfaceCard';

export default function CalendarScreen() {
  const t = useTheme();
  const [selected, setSelected] = useState(localDate());

  const { data: tasks = [] } = useQuery({
    queryKey: ['tasks', 'ALL'],
    queryFn: () => api.getTasks('ALL'),
  });
  const { data: billsOverview } = useQuery({
    queryKey: ['bills'],
    queryFn: api.getBills,
  });
  const bills = billsOverview?.bills || [];

  // Tasks without a due date are listed under today
  const taskDay = (dueAt?: string | null) => localDate(dueAt ? new Date(dueAt) : undefined);
  const marked = new Set([...bills.map((b) => b.dueDate), ...tasks.map((tk) => taskDay(tk.dueAt))]);
  const dayTasks = tasks.filter((tk) => taskDay(tk.dueAt) === selected);
  const dayBills = bills.filter((b) => b.dueDate === selected);

  return (
    <SafeAreaView style={[ui.safe, { backgroundColor: t.bg }]} edges={['top']}>
      <ScrollView contentContainerStyle={ui.scroll}>
        <Text style={[ui.h1, { color: t.text }]}>Calendar</Text>

        <SurfaceCard style={{ padding: 10 }}>
          <MonthCalendar selected={selected} onSelect={setSelected} marked={marked} />
        </SurfaceCard>

        <Text style={[ui.section, { color: t.text }]}>{dayLabel(selected)}</Text>
        {dayBills.length + dayTasks.length === 0 && (
          <SurfaceCard>
            <Text style={[ui.body, { color: t.textMuted }]}>Nothing planned. Tap + to add a task or bill.</Text>
          </SurfaceCard>
        )}
        {dayBills.map((b) => (
          <BillRow key={b.id} bill={b} />
        ))}
        {dayTasks.map((tk) => (
          <SurfaceCard key={tk.id} style={ui.row}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: t.text, fontWeight: '600', fontSize: 16 }}>{tk.title}</Text>
              <Text style={[ui.small, { color: t.textMuted }]}>
                {tk.dueAt ? timeLabel(new Date(tk.dueAt)) : 'No time set'}
                {tk.durationMinutes ? ` · ${tk.durationMinutes} min` : ''} · {tk.category?.name || 'Personal'}
              </Text>
            </View>
            <Pill
              label={enumLabel(tk.status)}
              bg={tk.status === 'COMPLETED' ? t.mintSoft : t.surfaceElevated}
              color={tk.status === 'COMPLETED' ? t.mint : t.textMuted}
            />
          </SurfaceCard>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
