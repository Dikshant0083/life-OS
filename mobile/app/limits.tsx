import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, AppState, Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { device, LimitApp } from '../modules/lifeos-device';
import { useTheme } from '@/theme/useTheme';
import { ui } from '@/theme/styles';
import { Chips } from '@/components/Choices';
import { NeedsAndroidApp } from '@/components/NeedsAndroidApp';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Sheet } from '@/components/Sheet';
import { SurfaceCard } from '@/components/SurfaceCard';

const NO_LIMIT = 'NONE';
const MINUTES = [NO_LIMIT, '2', '5', '10', '15', '30', '45', '60', '120'];
const minutesLabel = (m: string) => (m === NO_LIMIT ? 'No limit' : m === '60' ? '1 hour' : m === '120' ? '2 hours' : `${m} min`);

export default function LimitsScreen() {
  const t = useTheme();
  const [search, setSearch] = useState('');
  const [chosen, setChosen] = useState<LimitApp | null>(null);
  const { data, refetch } = useQuery({
    queryKey: ['limits'],
    queryFn: async () => ({ on: device!.isLimiterOn(), apps: await device!.getApps() }),
    enabled: Boolean(device),
    staleTime: 0,
  });

  useEffect(() => {
    // Coming back from the phone's settings
    const sub = AppState.addEventListener('change', (state) => state === 'active' && device && refetch());
    return () => sub.remove();
  }, [refetch]);

  const text = search.trim().toLowerCase();
  const apps = (data?.apps ?? [])
    .filter((a) => a.name.toLowerCase().includes(text))
    .sort((a, b) => Number(b.minutes !== null) - Number(a.minutes !== null) || a.name.localeCompare(b.name));

  return (
    <SafeAreaView style={[ui.safe, { backgroundColor: t.bg }]}>
      <KeyboardAwareScrollView bottomOffset={90} contentContainerStyle={[ui.scroll, { paddingBottom: 40 }]} keyboardShouldPersistTaps="handled">
        <ScreenHeader title="App limits" />
        {!device && <NeedsAndroidApp />}
        {device && !data && <ActivityIndicator color={t.primary} />}
        {data && !data.on && (
          <SurfaceCard style={{ gap: 10, backgroundColor: t.amberSoft }}>
            <Text style={[ui.section, { color: t.text, marginTop: 0 }]}>Turn on LifeOS app limits</Text>
            <Text style={[ui.body, { color: t.text }]}>
              LifeOS uses Android's accessibility service to see which app is open, count its minutes and go to the home
              screen when the time is over. It cannot read what is on your screen, and nothing about your apps leaves this phone.
            </Text>
            <Text style={[ui.body, { color: t.text }]}>Open settings, choose Installed apps, then LifeOS app limits, and turn it on.</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => Linking.sendIntent('android.settings.ACCESSIBILITY_SETTINGS')}
              style={[ui.button, { backgroundColor: t.primary }]}
            >
              <Text style={[ui.buttonText, { color: t.onPrimary }]}>Open accessibility settings</Text>
            </Pressable>
            <Text style={[ui.small, { color: t.text }]}>
              If Android says "Restricted setting": open App info, tap the three dots at the top, choose Allow restricted
              settings, then try again.
            </Text>
            <Pressable accessibilityRole="button" onPress={() => Linking.openSettings()} style={styles.link}>
              <Text style={[ui.label, { color: t.primary }]}>Open App info</Text>
            </Pressable>
          </SurfaceCard>
        )}
        {data && (
          <>
            <TextInput
              value={search}
              onChangeText={setSearch}
              accessibilityLabel="Search apps"
              placeholder="Search apps, such as Instagram"
              placeholderTextColor={t.textMuted}
              style={[ui.input, { color: t.text, backgroundColor: t.surface, borderColor: t.border }]}
            />
            <SurfaceCard style={{ paddingVertical: 4 }}>
              {apps.map((a, i) => (
                <Pressable
                  key={a.packageName}
                  accessibilityRole="button"
                  onPress={() => setChosen(a)}
                  style={[styles.app, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.border }]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: t.text, fontSize: 16, fontWeight: '600' }}>{a.name}</Text>
                    {a.minutes !== null && (
                      <Text style={[ui.small, { color: a.usedSeconds >= a.minutes * 60 ? t.red : t.textMuted }]}>
                        {a.usedSeconds >= a.minutes * 60 ? 'Time is over for today' : `${Math.floor(a.usedSeconds / 60)} min used today`}
                      </Text>
                    )}
                  </View>
                  <Text style={[ui.label, { color: a.minutes === null ? t.textMuted : t.primary }]}>
                    {a.minutes === null ? 'No limit' : `${minutesLabel(String(a.minutes))} a day`}
                  </Text>
                  <Ionicons name="chevron-forward" size={18} color={t.textMuted} />
                </Pressable>
              ))}
              {apps.length === 0 && (
                <Text style={[ui.body, { color: t.textMuted, textAlign: 'center', paddingVertical: 20 }]}>No app found.</Text>
              )}
            </SurfaceCard>
          </>
        )}
      </KeyboardAwareScrollView>

      <Sheet visible={Boolean(chosen)} title={chosen?.name ?? ''} onClose={() => setChosen(null)}>
        <Text style={[ui.label, { color: t.text }]}>Time allowed each day</Text>
        <Chips
          options={MINUTES}
          value={chosen?.minutes ? String(chosen.minutes) : NO_LIMIT}
          label={minutesLabel}
          onChange={(m) => {
            device!.setLimit(chosen!.packageName, m === NO_LIMIT ? null : Number(m));
            setChosen(null);
            refetch();
            if (m !== NO_LIMIT && !data?.on) {
              Alert.alert('App limits are off', 'Your limit is saved, but it only works after you turn on LifeOS app limits in the phone settings.', [
                { text: 'Not now', style: 'cancel' },
                { text: 'Open settings', onPress: () => Linking.sendIntent('android.settings.ACCESSIBILITY_SETTINGS') },
              ]);
            }
          }}
        />
        <Text style={[ui.small, { color: t.textMuted }]}>
          When the time is over, LifeOS goes to the home screen each time you open the app, until midnight.
        </Text>
      </Sheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  app: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56, paddingVertical: 8 },
  link: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
});
