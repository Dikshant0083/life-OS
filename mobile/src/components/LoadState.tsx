import React from 'react';
import { ActivityIndicator, Pressable, Text } from 'react-native';
import { useTheme } from '@/theme/useTheme';
import { ui } from '@/theme/styles';
import { SurfaceCard } from '@/components/SurfaceCard';

/** What a screen shows until its first data arrives: a spinner, or the error with a retry. */
export function LoadState({ error, onRetry }: { error: Error | null; onRetry: () => void }) {
  const t = useTheme();
  if (!error) return <ActivityIndicator color={t.primary} style={{ paddingVertical: 28 }} />;
  return (
    <SurfaceCard style={{ backgroundColor: t.redSoft }}>
      <Text style={[ui.label, { color: t.red }]}>Could not load this. {error.message}</Text>
      <Pressable accessibilityRole="button" onPress={onRetry} style={ui.button}>
        <Text style={[ui.buttonText, { color: t.red }]}>Try again</Text>
      </Pressable>
    </SurfaceCard>
  );
}
