import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/services/api';
import { useTheme } from '@/theme/useTheme';
import { ui } from '@/theme/styles';
import { addDays, dayLabel, durationLabel, localDate, timeLabel } from '@/theme/tokens';
import { FocusSession } from '@/types/api';
import { LoadState } from '@/components/LoadState';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SurfaceCard } from '@/components/SurfaceCard';

const total = (sessions: FocusSession[]) => sessions.reduce((acc, s) => acc + s.minutes, 0);

export default function FocusScreen() {
  const t = useTheme();
  const { data, error, refetch } = useQuery({
    queryKey: ['focus'],
    queryFn: api.getFocusSessions,
    refetchOnMount: 'always',
  });

  const weekAgo = addDays(localDate(), -6);
  const byDay = new Map<string, FocusSession[]>();
  data?.forEach((s) => {
    const day = localDate(new Date(s.finishedAt));
    byDay.set(day, [...(byDay.get(day) ?? []), s]);
  });

  return (
    <SafeAreaView style={[ui.safe, { backgroundColor: t.bg }]}>
      <ScrollView contentContainerStyle={[ui.scroll, { paddingBottom: 40 }]}>
        <ScreenHeader title="Focus time" />
        {!data && <LoadState error={error} onRetry={refetch} />}
        {data && (
          <>
            <View style={[ui.hero, { backgroundColor: t.hero }]}>
              <Text style={[ui.label, { color: t.onHeroMuted }]}>Last 7 days</Text>
              <Text style={[ui.figure, { color: t.onHero, fontSize: 40 }]}>
                {durationLabel(total(data.filter((s) => localDate(new Date(s.finishedAt)) >= weekAgo)))}
              </Text>
              <Text style={[ui.body, { color: t.onHero }]}>{durationLabel(total(data))} in the last 30 days</Text>
            </View>
            {data.length === 0 && (
              <SurfaceCard>
                <Text style={[ui.body, { color: t.textMuted, textAlign: 'center', paddingVertical: 20 }]}>
                  No focus time yet. Tap the timer next to any task to start.
                </Text>
              </SurfaceCard>
            )}
            {[...byDay].map(([day, sessions]) => (
              <View key={day} style={{ gap: 8 }}>
                <View style={[ui.row, { marginTop: 8 }]}>
                  <Text style={[ui.section, { color: t.text, marginTop: 0 }]}>{dayLabel(day)}</Text>
                  <Text style={[ui.label, { color: t.primary }]}>{durationLabel(total(sessions))}</Text>
                </View>
                <SurfaceCard style={{ paddingVertical: 4 }}>
                  {sessions.map((s, i) => (
                    <View
                      key={s.id}
                      style={[ui.row, styles.entry, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.border }]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: t.text, fontSize: 16, fontWeight: '600' }}>{s.title}</Text>
                        <Text style={[ui.small, { color: t.textMuted }]}>Finished {timeLabel(new Date(s.finishedAt))}</Text>
                      </View>
                      <Text style={[ui.figure, { color: t.text, fontSize: 15 }]}>{durationLabel(s.minutes)}</Text>
                    </View>
                  ))}
                </SurfaceCard>
              </View>
            ))}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({ entry: { paddingVertical: 12 } });
