import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { api } from '@/services/api';
import { useTheme } from '@/theme/useTheme';
import { ui } from '@/theme/styles';
import { localDate } from '@/theme/tokens';
import { remindOfTask } from '@/services/notifications';
import { useAppStore } from '@/store/useAppStore';
import { Priority, TaskResponse } from '@/types/api';
import { Chips, Segmented } from '@/components/Choices';
import { DateField } from '@/components/DateField';
import { Sheet } from '@/components/Sheet';
import { SurfaceCard } from '@/components/SurfaceCard';
import { TaskRow } from '@/components/TaskRow';

const FILTERS = ['TODAY', 'UPCOMING', 'OVERDUE', 'ALL'] as const;
const PRIORITIES: Priority[] = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];
const DEFAULT_CATEGORIES = ['Personal', 'Work', 'Education', 'Shopping', 'Health', 'Finance', 'Household', 'Travel'];
const RECURRENCES = ['NONE', 'DAILY', 'WEEKDAYS', 'WEEKLY', 'MONTHLY', 'YEARLY'] as const;

function inFilter(task: TaskResponse, filter: (typeof FILTERS)[number]): boolean {
  if (filter === 'ALL') return true;
  const today = localDate();
  const due = task.dueAt ? localDate(new Date(task.dueAt)) : null;
  const open = task.status === 'PENDING';
  if (filter === 'OVERDUE') return open && due !== null && due < today;
  if (filter === 'UPCOMING') return open && due !== null && due > today;
  const doneToday = Boolean(task.completedAt) && localDate(new Date(task.completedAt!)) === today;
  return (due === null || due <= today) && (open || doneToday);
}

export default function TasksScreen() {
  const t = useTheme();
  const qc = useQueryClient();
  const startFocus = useAppStore((s) => s.startFocus);
  const { add } = useLocalSearchParams<{ add?: string }>();

  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('ALL');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const [editing, setEditing] = useState<TaskResponse | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [due, setDue] = useState<Date | null>(null);
  const [priority, setPriority] = useState<Priority>('MEDIUM');
  const [categoryName, setCategoryName] = useState('Personal');
  const [recurrence, setRecurrence] = useState<(typeof RECURRENCES)[number]>('NONE');

  // One list for all four filters, so switching between them is instant
  const { data: tasks = [], isPending, error } = useQuery({ queryKey: ['tasks', 'ALL'], queryFn: () => api.getTasks('ALL') });

  const { data: categories } = useQuery({ queryKey: ['categories'], queryFn: api.getCategories });
  const categoryNames = categories?.map((c) => c.name).filter((n) => n !== 'Custom') ?? DEFAULT_CATEGORIES;
  const [newCategory, setNewCategory] = useState<string | null>(null); // null while the field is closed
  const categoryMutation = useMutation({
    mutationFn: (name: string) => api.createCategory(name),
    onSuccess: async (created) => {
      await qc.invalidateQueries({ queryKey: ['categories'] });
      setCategoryName(created.name);
      setNewCategory(null);
    },
  });

  const completeMutation = useMutation({
    mutationFn: (id: string) => api.completeTask(id, 0),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tasks'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const openForm = (task: TaskResponse | null) => {
    saveMutation.reset();
    deleteMutation.reset();
    categoryMutation.reset();
    setNewCategory(null);
    setEditing(task);
    setTitle(task?.title ?? '');
    setDescription(task?.description ?? '');
    setDue(task?.dueAt ? new Date(task.dueAt) : null);
    setPriority(task?.priority ?? 'MEDIUM');
    setCategoryName(task?.category?.name ?? 'Personal');
    setRecurrence('NONE');
    setModalOpen(true);
  };

  useEffect(() => {
    if (!add) return;
    // iOS cannot open this sheet while the quick capture one is still closing
    const id = setTimeout(() => openForm(null), 400);
    return () => clearTimeout(id);
  }, [add]);

  const onSaved = (saved?: TaskResponse | void) => {
    if (saved?.dueAt) remindOfTask(saved.title, new Date(saved.dueAt)).catch((e) => console.warn('Reminder will be set later:', e));
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setModalOpen(false);
    qc.invalidateQueries({ queryKey: ['tasks'] });
    qc.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const saveMutation = useMutation({
    mutationFn: () => {
      const input = {
        title: title.trim(),
        description: description.trim(),
        priority,
        categoryName,
        dueAt: due?.toISOString(),
      };
      if (editing) return api.updateTask(editing.id, input);
      return api.createTask({
        ...input,
        recurrence:
          recurrence === 'NONE'
            ? undefined
            : {
                frequency: recurrence,
                intervalValue: 1,
                weekdaysCsv: recurrence === 'WEEKDAYS' ? 'MON,TUE,WED,THU,FRI' : undefined,
              },
      });
    },
    onSuccess: (saved) => onSaved(saved),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.deleteTask(id),
    onSuccess: () => onSaved(),
  });

  const confirmDelete = (task: TaskResponse) =>
    Alert.alert('Delete task?', `"${task.title}" will be removed${task.recurrence ? ' and stop repeating' : ''}.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteMutation.mutate(task.id) },
    ]);

  const canSave = Boolean(title.trim()) && !saveMutation.isPending;
  const formError = saveMutation.error ?? deleteMutation.error;
  const inputStyle = [ui.input, { color: t.text, backgroundColor: t.surfaceElevated, borderColor: t.border }];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((item) => inFilter(item, filter) && item.title.toLowerCase().includes(q));
  }, [tasks, search, filter]);

  return (
    <SafeAreaView style={[ui.safe, { backgroundColor: t.bg }]} edges={['top']}>
      <ScrollView contentContainerStyle={ui.scroll} keyboardShouldPersistTaps="handled">
        <View style={ui.row}>
          <Text style={[ui.h1, { color: t.text }]}>Tasks</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => openForm(null)}
            style={[ui.addButton, { backgroundColor: t.primary }]}
          >
            <Ionicons name="add" size={20} color={t.onPrimary} />
            <Text style={{ color: t.onPrimary, fontWeight: '700', fontSize: 15 }}>Add task</Text>
          </Pressable>
        </View>

        <View style={[styles.searchBox, { backgroundColor: t.surface }]}>
          <Ionicons name="search" size={18} color={t.textMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            accessibilityLabel="Search tasks"
            placeholder="Search tasks"
            placeholderTextColor={t.textMuted}
            style={[styles.searchInput, { color: t.text }]}
          />
        </View>

        <Segmented options={FILTERS} value={filter} onChange={setFilter} />

        <SurfaceCard style={{ paddingVertical: 4 }}>
          {filtered.length === 0 ? (
            <Text style={[ui.body, { color: t.textMuted, textAlign: 'center', paddingVertical: 28 }]}>
              {isPending ? 'Loading your tasks...' : error && !tasks.length ? `Could not load your tasks. ${error.message}` : 'No tasks here yet.'}
            </Text>
          ) : (
            filtered.map((task, i) => (
              <TaskRow
                key={task.id}
                task={task}
                last={i === filtered.length - 1}
                onComplete={(id) => completeMutation.mutate(id)}
                onEdit={openForm}
                onFocus={(tk) => startFocus(tk.id, tk.title, tk.durationMinutes || 25)}
              />
            ))
          )}
        </SurfaceCard>
      </ScrollView>

      <Sheet visible={modalOpen} title={editing ? 'Edit task' : 'New task'} onClose={() => setModalOpen(false)}>
        <TextInput
          value={title}
          onChangeText={setTitle}
          accessibilityLabel="Task"
          placeholder="What do you need to do?"
          placeholderTextColor={t.textMuted}
          style={inputStyle}
        />

        <Text style={[ui.label, { color: t.text }]}>Remind me on</Text>
        {/* The API cannot clear a due date, so a task that has one must keep one */}
        <DateField value={due} onChange={setDue} placeholder="Pick a date and time" withTime clearable={!editing?.dueAt} />

        {!editing && (
          <>
            <Text style={[ui.label, { color: t.text }]}>Repeat</Text>
            <Chips options={RECURRENCES} value={recurrence} onChange={setRecurrence} />
          </>
        )}

        <Text style={[ui.label, { color: t.text }]}>Priority</Text>
        <Chips options={PRIORITIES} value={priority} onChange={setPriority} />

        <Text style={[ui.label, { color: t.text }]}>Category</Text>
        <Chips options={categoryNames} value={categoryName} onChange={setCategoryName} label={(c) => c} />
        {newCategory === null ? (
          <Pressable accessibilityRole="button" onPress={() => setNewCategory('')} style={styles.newCategory}>
            <Ionicons name="add" size={18} color={t.primary} />
            <Text style={[ui.label, { color: t.primary }]}>New category</Text>
          </Pressable>
        ) : (
          <View style={ui.row}>
            <TextInput
              value={newCategory}
              onChangeText={setNewCategory}
              maxLength={60}
              autoFocus
              accessibilityLabel="Category name"
              placeholder="Category name"
              placeholderTextColor={t.textMuted}
              style={[inputStyle, { flex: 1 }]}
            />
            <Pressable
              accessibilityRole="button"
              disabled={!newCategory.trim() || categoryMutation.isPending}
              onPress={() => categoryMutation.mutate(newCategory.trim())}
              style={[ui.button, { backgroundColor: t.primarySoft, opacity: newCategory.trim() ? 1 : 0.45 }]}
            >
              <Text style={[ui.buttonText, { color: t.primary }]}>Add</Text>
            </Pressable>
          </View>
        )}
        {categoryMutation.error && <Text style={[ui.label, { color: t.red }]}>{categoryMutation.error.message}</Text>}

        <TextInput
          value={description}
          onChangeText={setDescription}
          accessibilityLabel="Notes"
          placeholder="Notes (optional)"
          placeholderTextColor={t.textMuted}
          multiline
          style={inputStyle}
        />

        {formError && <Text style={[ui.label, { color: t.red }]}>{formError.message}</Text>}

        <Pressable
          accessibilityRole="button"
          disabled={!canSave}
          onPress={() => saveMutation.mutate()}
          style={[ui.button, { backgroundColor: t.primary, opacity: canSave ? 1 : 0.45 }]}
        >
          <Text style={[ui.buttonText, { color: t.onPrimary }]}>
            {saveMutation.isPending ? 'Saving...' : editing ? 'Save changes' : 'Create task'}
          </Text>
        </Pressable>
        {editing && (
          <Pressable accessibilityRole="button" onPress={() => confirmDelete(editing)} style={ui.button}>
            <Text style={[ui.buttonText, { color: t.red }]}>Delete task</Text>
          </Pressable>
        )}
      </Sheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  newCategory: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44, alignSelf: 'flex-start' },
  searchBox: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, borderRadius: 16 },
  searchInput: { flex: 1, fontSize: 16, minHeight: 48 },
});
