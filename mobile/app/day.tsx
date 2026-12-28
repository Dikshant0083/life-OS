import React, { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { api } from '@/services/api';
import { useTheme } from '@/theme/useTheme';
import { ui } from '@/theme/styles';
import { DayNote, TaskResponse } from '@/types/api';
import { Chips, Segmented } from '@/components/Choices';
import { LoadState } from '@/components/LoadState';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SurfaceCard } from '@/components/SurfaceCard';

const PARTS = ['MORNING_PLAN', 'NIGHT_REVIEW'] as const;
const MOODS = ['GREAT', 'OKAY', 'HARD'] as const;

export default function DayScreen() {
  const t = useTheme();
  const qc = useQueryClient();
  const [part, setPart] = useState<(typeof PARTS)[number]>(new Date().getHours() < 17 ? 'MORNING_PLAN' : 'NIGHT_REVIEW');
  const [text, setText] = useState('');

  const note = useQuery({ queryKey: ['day'], queryFn: api.getDayNote });
  const tasksQuery = useQuery({ queryKey: ['tasks', 'TODAY'], queryFn: () => api.getTasks('TODAY') });

  useEffect(() => setText(note.data?.note ?? ''), [note.data?.note]);

  const saveMutation = useMutation({
    scope: { id: 'day' }, // each save sends the whole day, so quick taps must arrive in order
    mutationFn: api.saveDayNote,
    onMutate: (next: DayNote) => qc.setQueryData(['day'], next),
    onError: (e) => {
      Alert.alert('Could not save', e.message);
      qc.invalidateQueries({ queryKey: ['day'] });
    },
  });
  const save = (change: Partial<DayNote>) => {
    const current = qc.getQueryData<DayNote>(['day']);
    if (current) saveMutation.mutate({ ...current, ...change });
  };

  const tasksChanged = () => {
    qc.invalidateQueries({ queryKey: ['tasks'] });
    qc.invalidateQueries({ queryKey: ['dashboard'] });
  };
  const completeMutation = useMutation({
    mutationFn: (id: string) => api.completeTask(id, 0),
    onSuccess: tasksChanged,
    onError: (e) => Alert.alert('Could not complete the task', e.message),
  });
  const tomorrowMutation = useMutation({
    mutationFn: (task: TaskResponse) => {
      const due = task.dueAt ? new Date(task.dueAt) : new Date(new Date().setHours(9, 0, 0, 0));
      const now = new Date();
      due.setFullYear(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      return api.updateTask(task.id, {
        title: task.title,
        priority: task.priority,
        categoryName: task.category?.name ?? 'Personal',
        dueAt: due.toISOString(),
      });
    },
    onSuccess: tasksChanged,
    onError: (e) => Alert.alert('Could not move the task', e.message),
  });

  const day = note.data;
  const tasks = tasksQuery.data ?? [];
  const open = tasks.filter((x) => x.status === 'PENDING');
  const done = tasks.filter((x) => x.status === 'COMPLETED');
  const top = day?.topTaskIds ?? [];
  // A task that was since moved or deleted must not use up one of the three places
  const toggleTop = (id: string) => {
    const current = top.filter((x) => tasks.some((task) => task.id === x));
    if (current.includes(id)) save({ topTaskIds: current.filter((x) => x !== id) });
    else if (current.length === 3) Alert.alert('Three is enough', 'Remove one first. A short list is easier to finish.');
    else save({ topTaskIds: [...current, id] });
  };

  return (
    <SafeAreaView style={[ui.safe, { backgroundColor: t.bg }]}>
      <KeyboardAwareScrollView bottomOffset={90} contentContainerStyle={[ui.scroll, { paddingBottom: 40 }]} keyboardShouldPersistTaps="handled">
        <ScreenHeader title="Your day" />
        <Segmented options={PARTS} value={part} onChange={setPart} />

        {(!day || !tasksQuery.data) && (
          <LoadState
            error={note.error ?? tasksQuery.error}
            onRetry={() => {
              note.refetch();
              tasksQuery.refetch();
            }}
          />
        )}

        {day && tasksQuery.data && part === 'MORNING_PLAN' && (
          <>
            <Text style={[ui.section, { color: t.text }]}>Pick up to 3 that matter most today</Text>
            <SurfaceCard style={{ paddingVertical: 4 }}>
              {tasks.length === 0 && (
                <Text style={[ui.body, { color: t.textMuted, textAlign: 'center', paddingVertical: 20 }]}>
                  No tasks for today. Add one from Home with the + button.
                </Text>
              )}
              {[...tasks].sort((a, b) => Number(top.includes(b.id)) - Number(top.includes(a.id))).map((task, i) => {
                const picked = top.includes(task.id);
                return (
                  <Pressable
                    key={task.id}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: picked }}
                    accessibilityLabel={`Top task: ${task.title}`}
                    onPress={() => toggleTop(task.id)}
                    style={[styles.task, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.border }]}
                  >
                    <Ionicons name={picked ? 'star' : 'star-outline'} size={24} color={picked ? t.amber : t.textMuted} />
                    <Text
                      style={{
                        flex: 1,
                        color: task.status === 'COMPLETED' ? t.textMuted : t.text,
                        fontSize: 16,
                        fontWeight: picked ? '700' : '500',
                        textDecorationLine: task.status === 'COMPLETED' ? 'line-through' : 'none',
                      }}
                    >
                      {task.title}
                    </Text>
                  </Pressable>
                );
              })}
            </SurfaceCard>
          </>
        )}

        {day && tasksQuery.data && part === 'NIGHT_REVIEW' && (
          <>
            <View style={[ui.hero, { backgroundColor: t.hero }]}>
              <Text style={[ui.label, { color: t.onHeroMuted }]}>Finished today</Text>
              <Text style={[ui.figure, { color: t.onHero, fontSize: 40 }]}>{done.length}</Text>
              <Text style={[ui.body, { color: t.onHero }]}>
                {top.length > 0
                  ? `${done.filter((x) => top.includes(x.id)).length} of your ${top.length} top ${top.length === 1 ? 'task' : 'tasks'}`
                  : open.length === 0
                    ? 'Nothing left for today'
                    : `${open.length} still open`}
              </Text>
            </View>

            {open.length > 0 && <Text style={[ui.section, { color: t.text }]}>Still open</Text>}
            {open.map((task) => (
              <SurfaceCard key={task.id} style={{ gap: 10 }}>
                <Text style={{ color: t.text, fontSize: 16, fontWeight: '600' }}>{task.title}</Text>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Move ${task.title} to tomorrow`}
                    disabled={tomorrowMutation.isPending}
                    onPress={() => tomorrowMutation.mutate(task)}
                    style={[styles.action, { backgroundColor: t.primarySoft }]}
                  >
                    <Text style={[ui.label, { color: t.primary }]}>Move to tomorrow</Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Mark ${task.title} done`}
                    disabled={completeMutation.isPending}
                    onPress={() => completeMutation.mutate(task.id)}
                    style={[styles.action, { backgroundColor: t.surfaceElevated }]}
                  >
                    <Text style={[ui.label, { color: t.text }]}>Already done</Text>
                  </Pressable>
                </View>
              </SurfaceCard>
            ))}

            <Text style={[ui.section, { color: t.text }]}>How was your day?</Text>
            <Chips<string> options={MOODS} value={day.mood ?? ''} onChange={(mood) => save({ mood: mood as DayNote['mood'] })} />
            <TextInput
              value={text}
              onChangeText={setText}
              multiline
              maxLength={1000}
              accessibilityLabel="Note about today"
              placeholder="What went well? (optional)"
              placeholderTextColor={t.textMuted}
              style={[ui.input, { minHeight: 90, textAlignVertical: 'top', color: t.text, backgroundColor: t.surface, borderColor: t.border }]}
            />
            <Pressable
              accessibilityRole="button"
              disabled={text === (day.note ?? '')}
              onPress={() => save({ note: text.trim() })}
              style={[ui.button, { backgroundColor: t.primary, opacity: text === (day.note ?? '') ? 0.45 : 1 }]}
            >
              <Text style={[ui.buttonText, { color: t.onPrimary }]}>Save note</Text>
            </Pressable>
          </>
        )}
      </KeyboardAwareScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  task: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14 },
  action: { flex: 1, minHeight: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
