import React, { useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { addDays, dayLabel, localDate, parseLocalDate, timeLabel } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { MonthCalendar } from '@/components/MonthCalendar';

interface Props {
  value: Date | null;
  onChange: (value: Date | null) => void;
  placeholder?: string;
  withTime?: boolean;
  clearable?: boolean;
  /** Offers Yesterday instead of days ahead */
  past?: boolean;
}

const TIMES = [
  { label: 'Morning', hour: 9 },
  { label: 'Afternoon', hour: 13 },
  { label: 'Evening', hour: 18 },
  { label: 'Night', hour: 21 },
];

/** 9 AM, or within the next hour when that has already passed today. */
function defaultTime(iso: string): Date {
  const d = parseLocalDate(iso);
  d.setHours(9);
  const now = new Date();
  if (iso !== localDate(now) || d > now) return d;
  d.setHours(now.getHours() + 1);
  if (localDate(d) !== iso) d.setTime(parseLocalDate(iso).setHours(23, 55));
  return d;
}

/** Pick a date (and time) by tapping; nothing is typed. */
export function DateField({ value, onChange, placeholder = 'Pick a date', withTime, clearable, past }: Props) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const today = localDate();
  const iso = value ? localDate(value) : null;

  const pickDay = (day: string) => {
    const next = value && withTime ? parseLocalDate(day) : withTime ? defaultTime(day) : parseLocalDate(day);
    if (value && withTime) next.setHours(value.getHours(), value.getMinutes());
    onChange(next);
    if (!withTime) setOpen(false);
  };

  const setTime = (hour: number, minute: number) => {
    const next = new Date(value!);
    next.setHours((hour + 24) % 24, (minute + 60) % 60, 0, 0);
    onChange(next);
  };

  const chip = (label: string, active: boolean, onPress: () => void) => (
    <Pressable
      key={label}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={[styles.chip, { backgroundColor: active ? t.primary : t.surfaceElevated }]}
    >
      <Text style={[styles.chipText, { color: active ? t.onPrimary : t.text }]}>{label}</Text>
    </Pressable>
  );

  const stepper = (name: string, text: string, step: (by: number) => void) => (
    <View style={[styles.stepper, { backgroundColor: t.surfaceElevated }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Earlier ${name}`} onPress={() => step(-1)} style={styles.step}>
        <Ionicons name="remove" size={20} color={t.primary} />
      </Pressable>
      <Text style={[styles.stepText, { color: t.text }]}>{text}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`Later ${name}`} onPress={() => step(1)} style={styles.step}>
        <Ionicons name="add" size={20} color={t.primary} />
      </Pressable>
    </View>
  );

  return (
    <View style={{ gap: 12 }}>
      <View style={[styles.field, { backgroundColor: t.surfaceElevated, borderColor: open ? t.primary : t.border }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          onPress={() => {
            Keyboard.dismiss();
            setOpen(!open);
          }}
          style={styles.fieldMain}
        >
          <Ionicons name="calendar-outline" size={20} color={t.primary} />
          <Text style={{ fontSize: 16, flex: 1, color: value ? t.text : t.textMuted }}>
            {value ? dayLabel(iso!) + (withTime ? `, ${timeLabel(value)}` : '') : placeholder}
          </Text>
        </Pressable>
        {value && clearable && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Remove date"
            onPress={() => {
              onChange(null);
              setOpen(false);
            }}
            style={styles.step}
          >
            <Ionicons name="close-circle" size={20} color={t.textMuted} />
          </Pressable>
        )}
      </View>

      <View style={styles.chips}>
        {chip('Today', iso === today, () => pickDay(today))}
        {past && chip('Yesterday', iso === addDays(today, -1), () => pickDay(addDays(today, -1)))}
        {!past && chip('Tomorrow', iso === addDays(today, 1), () => pickDay(addDays(today, 1)))}
        {!past && chip('In a week', iso === addDays(today, 7), () => pickDay(addDays(today, 7)))}
      </View>

      {open && <MonthCalendar selected={iso} onSelect={pickDay} />}

      {open && withTime && value && (
        <>
          <View style={styles.chips}>
            {TIMES.map((x) =>
              chip(x.label, value.getHours() === x.hour && value.getMinutes() === 0, () => setTime(x.hour, 0))
            )}
          </View>
          <View style={styles.time}>
            {stepper('hour', `${value.getHours() % 12 || 12} ${value.getHours() < 12 ? 'AM' : 'PM'}`, (by) =>
              setTime(value.getHours() + by, value.getMinutes())
            )}
            {stepper('minute', `${String(value.getMinutes()).padStart(2, '0')} min`, (by) =>
              setTime(value.getHours(), value.getMinutes() + by * 5)
            )}
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { flexDirection: 'row', alignItems: 'center', borderRadius: 14, borderWidth: 1 },
  fieldMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 50, paddingHorizontal: 14 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 14, minHeight: 40, borderRadius: 20, justifyContent: 'center' },
  chipText: { fontSize: 14, fontWeight: '600' },
  time: { flexDirection: 'row', gap: 10 },
  stepper: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: 14 },
  step: { width: 44, height: 46, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontSize: 16, fontWeight: '600', fontVariant: ['tabular-nums'] },
});
