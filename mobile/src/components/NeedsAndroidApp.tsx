import React from 'react';
import { Text } from 'react-native';
import { useTheme } from '@/theme/useTheme';
import { ui } from '@/theme/styles';
import { SurfaceCard } from '@/components/SurfaceCard';

export function NeedsAndroidApp() {
  const t = useTheme();
  return (
    <SurfaceCard>
      <Text style={[ui.body, { color: t.text }]}>This works in the installed LifeOS Android app. It is not possible inside Expo Go or on iPhone.</Text>
    </SurfaceCard>
  );
}
