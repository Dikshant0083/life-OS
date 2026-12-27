import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

interface Props {
  label: string;
  bg: string;
  color: string;
}

export function Pill({ label, bg, color }: Props) {
  return (
    <View style={[styles.pill, { backgroundColor: bg }]}>
      <Text style={[styles.text, { color }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, alignSelf: 'flex-start' },
  text: { fontSize: 12.5, fontWeight: '600' },
});
