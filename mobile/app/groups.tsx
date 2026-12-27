import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { api } from '@/services/api';
import { useTheme } from '@/theme/useTheme';
import { ui } from '@/theme/styles';
import { balanceLabel, countdownLabel, dayLabel } from '@/theme/tokens';
import { GroupForm } from '@/components/GroupForm';
import { LoadState } from '@/components/LoadState';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Sheet } from '@/components/Sheet';
import { SurfaceCard } from '@/components/SurfaceCard';

/** The trips, or the plain split groups. Both are groups; a trip has dates. */
export default function GroupsScreen() {
  const t = useTheme();
  const trips = useLocalSearchParams<{ kind?: string }>().kind !== 'splits';
  const [formOpen, setFormOpen] = useState(false);
  const { data, error, refetch } = useQuery({ queryKey: ['groups'], queryFn: api.getGroups });
  const qc = useQueryClient();
  const [joinOpen, setJoinOpen] = useState(false);
  const [code, setCode] = useState('');
  const join = useMutation({
    mutationFn: () => api.joinGroup(code.trim()),
    onSuccess: (g) => {
      setJoinOpen(false);
      setCode('');
      qc.setQueryData(['group', g.id], g);
      qc.invalidateQueries({ queryKey: ['groups'] });
      router.push({ pathname: '/group/[id]', params: { id: g.id } });
    },
  });
  const groups = (data ?? []).filter((g) => Boolean(g.startDate) === trips);

  return (
    <SafeAreaView style={[ui.safe, { backgroundColor: t.bg }]}>
      <ScrollView contentContainerStyle={[ui.scroll, { paddingBottom: 40 }]}>
        <ScreenHeader title={trips ? 'Trips' : 'Split costs'}>
          <Pressable accessibilityRole="button" onPress={() => setFormOpen(true)} style={[ui.addButton, { backgroundColor: t.primary }]}>
            <Ionicons name="add" size={20} color={t.onPrimary} />
            <Text style={{ color: t.onPrimary, fontWeight: '700', fontSize: 15 }}>{trips ? 'New trip' : 'New group'}</Text>
          </Pressable>
        </ScreenHeader>

        {!data && <LoadState error={error} onRetry={refetch} />}
        {data && groups.length === 0 && (
          <SurfaceCard style={styles.empty}>
            <Ionicons name={trips ? 'airplane-outline' : 'people-outline'} size={36} color={t.primary} />
            <Text style={[ui.section, { color: t.text, marginTop: 0 }]}>{trips ? 'Where to next?' : 'Share costs with friends'}</Text>
            <Text style={[ui.body, { color: t.textMuted, textAlign: 'center' }]}>
              {trips
                ? 'Plan the days, pack, and split the costs. LifeOS counts down to the day you leave.'
                : 'For friends or family. Add who paid for what, keep one shared list, and see who owes whom.'}
            </Text>
          </SurfaceCard>
        )}
        {groups.map((g) => (
          <Pressable
            key={g.id}
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/group/[id]', params: { id: g.id } })}
          >
            <SurfaceCard style={ui.row}>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={{ color: t.text, fontSize: 18, fontWeight: '700' }}>{g.name}</Text>
                <Text style={[ui.small, { color: t.textMuted }]}>
                  {g.startDate ? `${dayLabel(g.startDate)} · ${countdownLabel(g)}` : g.members.map((m) => m.name).join(', ')}
                </Text>
                <Text style={[ui.label, { color: t.primary }]}>{balanceLabel(g)}</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={t.textMuted} />
            </SurfaceCard>
          </Pressable>
        ))}
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            join.reset();
            setJoinOpen(true);
          }}
          style={[ui.button, { backgroundColor: t.primarySoft }]}
        >
          <Text style={[ui.buttonText, { color: t.primary }]}>Join with a code</Text>
        </Pressable>
      </ScrollView>

      <Sheet visible={joinOpen} title="Join with a code" onClose={() => setJoinOpen(false)}>
        <TextInput
          value={code}
          onChangeText={setCode}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={12}
          accessibilityLabel="Invite code"
          placeholder="The 8-letter code from your friend"
          placeholderTextColor={t.textMuted}
          style={[ui.input, { color: t.text, backgroundColor: t.surfaceElevated, borderColor: t.border }]}
        />
        {join.error && <Text style={[ui.label, { color: t.red }]}>{join.error.message}</Text>}
        <Pressable
          accessibilityRole="button"
          disabled={!code.trim() || join.isPending}
          onPress={() => join.mutate()}
          style={[ui.button, { backgroundColor: t.primary, opacity: code.trim() ? 1 : 0.45 }]}
        >
          <Text style={[ui.buttonText, { color: t.onPrimary }]}>{join.isPending ? 'Joining...' : 'Join'}</Text>
        </Pressable>
      </Sheet>

      <GroupForm
        visible={formOpen}
        trip={trips}
        onClose={() => setFormOpen(false)}
        onSaved={(g) => {
          setFormOpen(false);
          router.push({ pathname: '/group/[id]', params: { id: g.id } });
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({ empty: { alignItems: 'center', gap: 8, paddingVertical: 32 } });
