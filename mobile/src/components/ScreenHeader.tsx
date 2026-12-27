import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme/useTheme';
import { ui } from '@/theme/styles';

/** Back button and title for screens outside the tabs. */
export function ScreenHeader({ title, children }: { title: string; children?: React.ReactNode }) {
  const t = useTheme();
  return (
    <View style={ui.row}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => router.back()} style={styles.back}>
        <Ionicons name="chevron-back" size={26} color={t.text} />
      </Pressable>
      <Text style={[ui.h1, { color: t.text, flex: 1 }]}>{title}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  back: { width: 44, height: 44, marginLeft: -12, marginRight: -12, alignItems: 'center', justifyContent: 'center' },
});
