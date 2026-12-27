import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { TaskResponse } from '@/types/api';
import { useTheme } from '@/theme/useTheme';
import { dayLabel, enumLabel, localDate, timeLabel } from '@/theme/tokens';
import { ui } from '@/theme/styles';
import { Pill } from './Pill';

interface Props {
  task: TaskResponse;
  last?: boolean;
  onComplete: (id: string) => void;
  onFocus?: (task: TaskResponse) => void;
  onEdit?: (task: TaskResponse) => void;
}

export function TaskRow({ task, last, onComplete, onFocus, onEdit }: Props) {
  const t = useTheme();
  const scale = useSharedValue(1);
  const done = task.status === 'COMPLETED';
  const due = task.dueAt ? new Date(task.dueAt) : null;
  const overdue = !done && due !== null && due < new Date();

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const priorityColor =
    task.priority === 'URGENT'
      ? t.red
      : task.priority === 'HIGH'
        ? t.amber
        : task.priority === 'MEDIUM'
          ? t.primary
          : t.textMuted;

  const handleToggle = () => {
    if (done) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    scale.value = withSpring(0.96, { damping: 14 }, () => {
      scale.value = withSpring(1);
    });
    onComplete(task.id);
  };

  return (
    <Animated.View style={[styles.row, { borderBottomColor: t.border, borderBottomWidth: last ? 0 : 1 }, animStyle]}>
      <Pressable
        onPress={handleToggle}
        hitSlop={12}
        accessibilityRole="checkbox"
        accessibilityLabel={`Complete ${task.title}`}
        accessibilityState={{ checked: done }}
        style={[
          styles.checkbox,
          {
            borderColor: done ? t.mint : priorityColor,
            backgroundColor: done ? t.mint : 'transparent',
          },
        ]}
      >
        {done && <Ionicons name="checkmark" size={16} color={t.surface} />}
      </Pressable>

      <Pressable style={styles.body} disabled={!onEdit} onPress={() => onEdit?.(task)}>
        <Text
          style={[
            styles.title,
            { color: t.text, opacity: done ? 0.5 : 1, textDecorationLine: done ? 'line-through' : 'none' },
          ]}
          numberOfLines={2}
        >
          {task.title}
        </Text>

        <View style={styles.meta}>
          {task.priority === 'URGENT' && !done && (
            <Pill label="Urgent" bg={t.redSoft} color={t.red} />
          )}
          {task.priority === 'HIGH' && !done && (
            <Pill label="High" bg={t.amberSoft} color={t.amber} />
          )}
          {due && (
            <Text style={[ui.small, { color: overdue ? t.red : t.textMuted }]}>
              {dayLabel(localDate(due))}, {timeLabel(due)}
            </Text>
          )}
          {task.category && (
            <Text style={[ui.small, { color: t.textMuted }]}>{task.category.name}</Text>
          )}
          {task.recurrence && (
            <Text style={[ui.small, { color: t.primary }]}>{enumLabel(task.recurrence.frequency)}</Text>
          )}
        </View>
      </Pressable>

      {!done && onFocus && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Start focus timer for ${task.title}`}
          onPress={() => {
            Haptics.selectionAsync();
            onFocus(task);
          }}
          style={[styles.focusBtn, { backgroundColor: t.primarySoft }]}
        >
          <Ionicons name="timer-outline" size={20} color={t.primary} />
        </Pressable>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, gap: 12 },
  checkbox: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, gap: 4 },
  title: { fontSize: 16, fontWeight: '600', lineHeight: 22 },
  meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 10, rowGap: 4 },
  focusBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
