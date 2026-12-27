import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { enumLabel } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

interface Props<T extends string> {
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
  label?: (value: T) => string;
}

/** Wrapping set of choices, for forms. */
export function Chips<T extends string>({ options, value, onChange, label = enumLabel }: Props<T>) {
  const t = useTheme();
  return (
    <View style={styles.chips}>
      {options.map((o) => (
        <Pressable
          key={o}
          accessibilityRole="button"
          accessibilityState={{ selected: o === value }}
          onPress={() => onChange(o)}
          style={[styles.chip, { backgroundColor: o === value ? t.primary : t.surfaceElevated }]}
        >
          <Text style={[styles.text, { color: o === value ? t.onPrimary : t.text }]}>{label(o)}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/** One full-width row of choices, for switching what a screen shows. */
export function Segmented<T extends string>({ options, value, onChange }: Props<T>) {
  const t = useTheme();
  return (
    <View style={[styles.segmented, { backgroundColor: t.surfaceElevated }]}>
      {options.map((o) => (
        <Pressable
          key={o}
          accessibilityRole="button"
          accessibilityState={{ selected: o === value }}
          onPress={() => onChange(o)}
          style={[styles.segment, o === value && { backgroundColor: t.surface }]}
        >
          <Text style={[styles.text, { color: o === value ? t.text : t.textMuted }]}>{enumLabel(o)}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 14, minHeight: 40, borderRadius: 20, justifyContent: 'center' },
  segmented: { flexDirection: 'row', padding: 4, borderRadius: 16 },
  segment: { flex: 1, minHeight: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  text: { fontSize: 14, fontWeight: '600' },
});
