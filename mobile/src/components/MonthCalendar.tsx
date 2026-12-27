import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { localDate, parseLocalDate } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

interface Props {
  /** YYYY-MM-DD */
  selected: string | null;
  onSelect: (iso: string) => void;
  /** Dates that get a dot */
  marked?: Set<string>;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function MonthCalendar({ selected, onSelect, marked }: Props) {
  const t = useTheme();
  const today = localDate();
  const [month, setMonth] = useState((selected ?? today).slice(0, 7));

  useEffect(() => {
    if (selected) setMonth(selected.slice(0, 7));
  }, [selected]);

  const first = parseLocalDate(`${month}-01`);
  const dayCount = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const move = (by: number) =>
    setMonth(localDate(new Date(first.getFullYear(), first.getMonth() + by, 1)).slice(0, 7));

  const arrow = (by: number, icon: 'chevron-back' | 'chevron-forward', label: string) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => move(by)} style={styles.arrow}>
      <Ionicons name={icon} size={22} color={t.primary} />
    </Pressable>
  );

  return (
    <View>
      <View style={styles.header}>
        {arrow(-1, 'chevron-back', 'Previous month')}
        <Text style={[styles.month, { color: t.text }]}>
          {first.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
        </Text>
        {arrow(1, 'chevron-forward', 'Next month')}
      </View>
      <View style={styles.grid}>
        {WEEKDAYS.map((d) => (
          <Text key={d} style={[styles.weekday, { color: t.textMuted }]}>
            {d}
          </Text>
        ))}
        {Array.from({ length: first.getDay() }, (_, i) => (
          <View key={`blank-${i}`} style={styles.cell} />
        ))}
        {Array.from({ length: dayCount }, (_, i) => {
          const iso = `${month}-${String(i + 1).padStart(2, '0')}`;
          const active = iso === selected;
          const color = active ? t.onPrimary : iso === today ? t.primary : t.text;
          return (
            <Pressable
              key={iso}
              accessibilityRole="button"
              accessibilityLabel={parseLocalDate(iso).toDateString()}
              accessibilityState={{ selected: active }}
              onPress={() => onSelect(iso)}
              style={styles.cell}
            >
              <View
                style={[
                  styles.day,
                  iso === today && { borderWidth: 1.5, borderColor: t.primary },
                  active && { backgroundColor: t.primary },
                ]}
              >
                <Text style={{ fontSize: 15, fontWeight: active || iso === today ? '700' : '500', color }}>{i + 1}</Text>
                {marked?.has(iso) && <View style={[styles.dot, { backgroundColor: active ? t.onPrimary : t.accent }]} />}
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  month: { fontSize: 16, fontWeight: '700' },
  arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  weekday: { width: '14.28%', textAlign: 'center', fontSize: 12.5, fontWeight: '600', paddingBottom: 6 },
  cell: { width: '14.28%', height: 44, alignItems: 'center', justifyContent: 'center' },
  day: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', bottom: 4, width: 5, height: 5, borderRadius: 3 },
});
