import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { api } from '@/services/api';
import { useTheme } from '@/theme/useTheme';
import { ui } from '@/theme/styles';
import { addDays, dayLabel, localDate, parseLocalDate } from '@/theme/tokens';
import { Habit } from '@/types/api';
import { LoadState } from '@/components/LoadState';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SurfaceCard } from '@/components/SurfaceCard';

const IDEAS = ['Drink water', 'Walk 30 minutes', 'Read 10 pages', 'Sleep by 11', 'No sugar', 'Meditate'];

export default function HabitsScreen() {
  const t = useTheme();
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const { data, error, refetch } = useQuery({ queryKey: ['habits'], queryFn: api.getHabits });

  const onSuccess = (habits: Habit[]) => {
    qc.setQueryData(['habits'], habits);
  };
  const createMutation = useMutation({
    mutationFn: (value: string) => api.createHabit(value),
    onSuccess: (habits) => {
      setName('');
      onSuccess(habits);
    },
    onError: (e) => Alert.alert('Could not add the habit', e.message),
  });
  const checkMutation = useMutation({
    mutationFn: (v: { id: string; day: string; done: boolean }) => api.checkHabit(v.id, v.day, v.done),
    onSuccess,
    onError: (e) => Alert.alert('Could not save', e.message),
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.deleteHabit(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['habits'] }),
    onError: (e) => Alert.alert('Could not delete', e.message),
  });

  const today = localDate();
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const ideas = IDEAS.filter((idea) => !data?.some((h) => h.name === idea));

  return (
    <SafeAreaView style={[ui.safe, { backgroundColor: t.bg }]}>
      <KeyboardAwareScrollView bottomOffset={90} contentContainerStyle={[ui.scroll, { paddingBottom: 40 }]} keyboardShouldPersistTaps="handled">
        <ScreenHeader title="Habits" />
        {!data && <LoadState error={error} onRetry={refetch} />}

        {data?.map((h) => (
          <SurfaceCard key={h.id} style={{ gap: 12 }}>
            <View style={ui.row}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: t.text, fontSize: 17, fontWeight: '700' }}>{h.name}</Text>
                <Text style={[ui.small, { color: t.textMuted }]}>
                  {h.streak === 0 ? 'Tick today to start a streak' : `${h.streak} ${h.streak === 1 ? 'day' : 'days'} in a row`}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Delete ${h.name}`}
                onPress={() =>
                  Alert.alert('Delete habit?', `"${h.name}" and its history will be removed.`, [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Delete', style: 'destructive', onPress: () => deleteMutation.mutate(h.id) },
                  ])
                }
                style={styles.delete}
              >
                <Ionicons name="trash-outline" size={20} color={t.textMuted} />
              </Pressable>
            </View>
            <View style={styles.week}>
              {week.map((day) => {
                const done = h.doneDays.includes(day);
                return (
                  <Pressable
                    key={day}
                    accessibilityRole="checkbox"
                    accessibilityLabel={`${h.name}, ${dayLabel(day)}`}
                    accessibilityState={{ checked: done }}
                    onPress={() => {
                      Haptics.selectionAsync();
                      checkMutation.mutate({ id: h.id, day, done: !done });
                    }}
                    style={styles.day}
                  >
                    <Text style={[ui.small, { color: day === today ? t.primary : t.textMuted, fontWeight: '600' }]}>
                      {parseLocalDate(day).toLocaleDateString('en-IN', { weekday: 'short' })}
                    </Text>
                    <View
                      style={[
                        styles.circle,
                        { backgroundColor: done ? t.primary : t.surfaceElevated },
                        day === today && !done && { borderWidth: 2, borderColor: t.primary },
                      ]}
                    >
                      {done && <Ionicons name="checkmark" size={20} color={t.onPrimary} />}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </SurfaceCard>
        ))}

        {data && (
          <>
            <Text style={[ui.section, { color: t.text }]}>Add a habit</Text>
            <View style={styles.ideas}>
              {ideas.map((idea) => (
                <Pressable
                  key={idea}
                  accessibilityRole="button"
                  disabled={createMutation.isPending}
                  onPress={() => createMutation.mutate(idea)}
                  style={[styles.idea, { backgroundColor: t.primarySoft }]}
                >
                  <Text style={[ui.label, { color: t.primary }]}>{idea}</Text>
                </Pressable>
              ))}
            </View>
            <View style={ui.row}>
              <TextInput
                value={name}
                onChangeText={setName}
                maxLength={80}
                accessibilityLabel="Habit name"
                placeholder="Or write your own"
                placeholderTextColor={t.textMuted}
                style={[ui.input, { flex: 1, color: t.text, backgroundColor: t.surface, borderColor: t.border }]}
              />
              <Pressable
                accessibilityRole="button"
                disabled={!name.trim() || createMutation.isPending}
                onPress={() => createMutation.mutate(name.trim())}
                style={[ui.button, { backgroundColor: t.primary, opacity: name.trim() ? 1 : 0.45 }]}
              >
                <Text style={[ui.buttonText, { color: t.onPrimary }]}>Add habit</Text>
              </Pressable>
            </View>
          </>
        )}
      </KeyboardAwareScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  delete: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  week: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { alignItems: 'center', gap: 6, flex: 1 },
  circle: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  ideas: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  idea: { paddingHorizontal: 14, minHeight: 44, borderRadius: 22, justifyContent: 'center' },
});
