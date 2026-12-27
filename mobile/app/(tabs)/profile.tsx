import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, Share, Switch, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/services/api';
import { clearReminders } from '@/services/notifications';
import { useAppStore } from '@/store/useAppStore';
import { useTheme } from '@/theme/useTheme';
import { ui } from '@/theme/styles';
import { timeLabel } from '@/theme/tokens';
import { PreferencesDto, ProfileResponse } from '@/types/api';
import { Chips, Segmented } from '@/components/Choices';
import { Sheet } from '@/components/Sheet';
import { SurfaceCard } from '@/components/SurfaceCard';
import { Pill } from '@/components/Pill';
import { ServerAddress } from '@/components/ServerAddress';

const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD', 'AUD', 'CAD'];
const TIMEZONES = [
  'Asia/Kolkata', 'Asia/Dubai', 'Asia/Singapore', 'Europe/London', 'Europe/Berlin',
  'America/New_York', 'America/Los_Angeles', 'Australia/Sydney',
];

const toMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));

/** Moves a "22:30" time in half-hour steps; `skip` is a time it must not land on. */
function TimeRow({ label, value, skip, onChange }: { label: string; value: string; skip?: string; onChange: (v: string) => void }) {
  const t = useTheme();
  const step = (by: number) => {
    let next = toMinutes(value);
    let text: string;
    do {
      next = (next + by * 30 + 1440) % 1440;
      text = `${String(Math.floor(next / 60)).padStart(2, '0')}:${String(next % 60).padStart(2, '0')}`;
    } while (text === skip);
    onChange(text);
  };
  const button = (by: number, icon: 'remove' | 'add', name: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label} ${name}`}
      onPress={() => step(by)}
      style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
    >
      <Ionicons name={icon} size={20} color={t.primary} />
    </Pressable>
  );
  return (
    <View style={ui.row}>
      <Text style={{ color: t.text, fontWeight: '600', flex: 1 }}>{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: t.surfaceElevated, borderRadius: 14 }}>
        {button(-1, 'remove', 'earlier')}
        <Text style={{ color: t.text, fontWeight: '600', minWidth: 72, textAlign: 'center', fontVariant: ['tabular-nums'] }}>
          {timeLabel(new Date(2000, 0, 1, 0, toMinutes(value)))}
        </Text>
        {button(1, 'add', 'later')}
      </View>
    </View>
  );
}

export default function ProfileScreen() {
  const t = useTheme();
  const qc = useQueryClient();
  const user = useAppStore((s) => s.user);
  const offlineDemo = useAppStore((s) => s.offlineDemoMode);
  const themePref = useAppStore((s) => s.themePreference);
  const setThemePref = useAppStore((s) => s.setThemePreference);
  const clearSession = useAppStore((s) => s.clearSession);

  const { data: profile } = useQuery({
    queryKey: ['profile'],
    queryFn: api.getProfile,
  });

  const [sheet, setSheet] = useState<'name' | 'region' | null>(null);
  const [name, setName] = useState('');
  const nameMutation = useMutation({
    mutationFn: () => api.updateName(name.trim()),
    onSuccess: () => {
      setSheet(null);
      qc.invalidateQueries({ queryKey: ['profile'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
  const deviceZone = Intl.DateTimeFormat().resolvedOptions().timeZone.replace('Asia/Calcutta', 'Asia/Kolkata'); // old name, same zone

  const prefMutation = useMutation({
    mutationKey: ['preferences'],
    scope: { id: 'preferences' }, // each save sends every preference, so quick taps must arrive in order
    mutationFn: api.updatePreferences,
    onMutate: async (next: PreferencesDto) => {
      await qc.cancelQueries({ queryKey: ['profile'] });
      qc.setQueryData<ProfileResponse>(['profile'], (old) => old && { ...old, preferences: next });
    },
    onError: (e) => Alert.alert('Could not save', e.message),
    onSettled: () => {
      if (qc.isMutating({ mutationKey: ['preferences'] }) === 1) qc.invalidateQueries({ queryKey: ['profile'] });
    },
  });

  const prefs = profile?.preferences;

  const save = (change: Partial<PreferencesDto>) => {
    const current = qc.getQueryData<ProfileResponse>(['profile'])?.preferences;
    if (current) prefMutation.mutate({ ...current, ...change });
  };
  const quietOn = prefs ? prefs.quietHoursStart !== prefs.quietHoursEnd : false;

  const endSession = async () => {
    await clearReminders().catch(() => {});
    await clearSession();
    qc.clear();
    router.replace('/welcome');
  };

  const handleLogout = async () => {
    await api.logout().catch(() => {}); // signing out must work offline too
    await endSession();
  };

  const exportMutation = useMutation({
    // shortcut: shared as text, which Android caps near 1 MB; write a file with expo-file-system if exports outgrow it
    mutationFn: async () =>
      Share.share({ title: 'LifeOS export', message: JSON.stringify(await api.exportData(), null, 2) }),
    onError: (e) => Alert.alert('Export failed', e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: api.deleteAccount,
    onSuccess: endSession,
    onError: (e) => Alert.alert('Could not delete account', e.message),
  });

  return (
    <SafeAreaView style={[ui.safe, { backgroundColor: t.bg }]} edges={['top']}>
      <ScrollView contentContainerStyle={ui.scroll}>
        <Text style={[ui.h1, { color: t.text }]}>Profile</Text>

        <SurfaceCard>
          <View style={ui.row}>
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={{ color: t.text, fontSize: 20, fontWeight: '700' }}>{user?.fullName || 'LifeOS User'}</Text>
              <Text style={{ color: t.textMuted, fontSize: 14 }}>{user?.email}</Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  nameMutation.reset();
                  setName(user?.fullName ?? '');
                  setSheet('name');
                }}
                style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' }}
              >
                <Text style={[ui.label, { color: t.primary }]}>Edit name</Text>
              </Pressable>
            </View>
            <Pill
              label={user?.testUser ? (offlineDemo ? 'Test user, offline' : 'Test user') : (user?.planTier || 'FREE')}
              bg={t.primarySoft}
              color={t.primary}
            />
          </View>
        </SurfaceCard>

        {profile && !profile.emailVerified && (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/verify-code', params: { mode: 'VERIFY', email: profile.email } })}
            style={[ui.button, { backgroundColor: t.amberSoft}]}
          >
            <Text style={{ color: t.amber, fontWeight: '700', fontSize: 16 }}>Verify your email</Text>
          </Pressable>
        )}

        <Text style={[ui.section, { color: t.text }]}>Theme</Text>
        <Segmented options={['LIGHT', 'DARK', 'SYSTEM'] as const} value={themePref} onChange={setThemePref} />

        <Text style={[ui.section, { color: t.text }]}>Preferences</Text>
        <SurfaceCard style={{ gap: 14 }}>
          <View style={ui.row}>
            <Text style={{ color: t.text, fontWeight: '600' }}>Timezone</Text>
            <Text style={{ color: t.textMuted }}>{prefs?.timezone || 'Asia/Kolkata'}</Text>
          </View>
          <View style={ui.row}>
            <Text style={{ color: t.text, fontWeight: '600' }}>Currency</Text>
            <Text style={{ color: t.textMuted }}>{prefs?.currency || 'INR'}</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            disabled={!prefs}
            onPress={() => setSheet('region')}
            style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' }}
          >
            <Text style={[ui.label, { color: t.primary }]}>Change timezone or currency</Text>
          </Pressable>
          <View style={ui.row}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: t.text, fontWeight: '600' }}>AI suggestions</Text>
              <Text style={{ color: t.textMuted, fontSize: 13 }}>Let the assistant read my tasks, bills and monthly spending. They go to the AI service when smart AI is on</Text>
            </View>
            <Switch
              value={prefs?.aiRoutineConsent ?? false}
              onValueChange={(v) => save({ aiRoutineConsent: v })}
              trackColor={{ true: t.primary, false: t.border }}
            />
          </View>
        </SurfaceCard>

        {prefs && (
          <>
            <Text style={[ui.section, { color: t.text }]}>Reminders</Text>
            <SurfaceCard style={{ gap: 14 }}>
              <View style={ui.row}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: t.text, fontWeight: '600' }}>Phone notifications</Text>
                  <Text style={{ color: t.textMuted, fontSize: 13 }}>When off, reminders only appear inside the app</Text>
                </View>
                <Switch
                  accessibilityLabel="Phone notifications"
                  value={prefs.notificationsEnabled}
                  onValueChange={(v) => save({ notificationsEnabled: v })}
                  trackColor={{ true: t.primary, false: t.border }}
                />
              </View>
              <TimeRow
                label="Morning briefing and bills"
                value={prefs.morningBriefingTime}
                onChange={(v) => save({ morningBriefingTime: v })}
              />
              <View style={ui.row}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: t.text, fontWeight: '600' }}>Quiet hours</Text>
                  <Text style={{ color: t.textMuted, fontSize: 13 }}>Reminders wait until quiet hours end</Text>
                </View>
                <Switch
                  accessibilityLabel="Quiet hours"
                  value={quietOn}
                  onValueChange={(v) =>
                    save(v ? { quietHoursStart: '22:30', quietHoursEnd: '07:00' } : { quietHoursStart: '00:00', quietHoursEnd: '00:00' })
                  }
                  trackColor={{ true: t.primary, false: t.border }}
                />
              </View>
              {quietOn && (
                <>
                  <TimeRow label="From" value={prefs.quietHoursStart} skip={prefs.quietHoursEnd} onChange={(v) => save({ quietHoursStart: v })} />
                  <TimeRow label="Until" value={prefs.quietHoursEnd} skip={prefs.quietHoursStart} onChange={(v) => save({ quietHoursEnd: v })} />
                </>
              )}
            </SurfaceCard>
          </>
        )}

        <Pressable
          onPress={() => Alert.alert('LifeOS Account', 'Sign out of this session?', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Sign Out', style: 'destructive', onPress: handleLogout },
          ])}
          style={[ui.button, { backgroundColor: t.redSoft }]}
        >
          <Text style={{ color: t.red, fontWeight: '700', fontSize: 16 }}>Log out</Text>
        </Pressable>

        <Text style={[ui.section, { color: t.text }]}>Your data</Text>
        <SurfaceCard style={{ gap: 16 }}>
          <Pressable accessibilityRole="button" disabled={exportMutation.isPending} onPress={() => exportMutation.mutate()}>
            <Text style={{ color: t.primary, fontWeight: '700' }}>
              {exportMutation.isPending ? 'Preparing export...' : 'Export my data'}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={deleteMutation.isPending}
            onPress={() =>
              Alert.alert('Delete account?', 'This permanently deletes your tasks, bills, expenses, habits, trips and everything else you saved. It cannot be undone.', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Delete', style: 'destructive', onPress: () => deleteMutation.mutate() },
              ])
            }
          >
            <Text style={{ color: t.red, fontWeight: '700' }}>
              {deleteMutation.isPending ? 'Deleting...' : 'Delete account'}
            </Text>
          </Pressable>
        </SurfaceCard>
        <ServerAddress />
      </ScrollView>

      <Sheet visible={sheet === 'name'} title="Your name" onClose={() => setSheet(null)}>
        <TextInput
          value={name}
          onChangeText={setName}
          maxLength={120}
          accessibilityLabel="Full name"
          style={[ui.input, { color: t.text, backgroundColor: t.surfaceElevated, borderColor: t.border }]}
        />
        {nameMutation.error && <Text style={[ui.label, { color: t.red }]}>{nameMutation.error.message}</Text>}
        <Pressable
          accessibilityRole="button"
          disabled={name.trim().length < 2 || nameMutation.isPending}
          onPress={() => nameMutation.mutate()}
          style={[ui.button, { backgroundColor: t.primary, opacity: name.trim().length < 2 ? 0.45 : 1 }]}
        >
          <Text style={[ui.buttonText, { color: t.onPrimary }]}>Save name</Text>
        </Pressable>
      </Sheet>

      <Sheet visible={sheet === 'region' && Boolean(prefs)} title="Timezone and currency" onClose={() => setSheet(null)}>
        <Text style={[ui.label, { color: t.text }]}>Timezone</Text>
        <Chips
          options={[...new Set([deviceZone, ...TIMEZONES])]}
          value={prefs?.timezone ?? ''}
          onChange={(timezone) => save({ timezone })}
          label={(z) => z.split('/').pop()!.replace(/_/g, ' ')}
        />
        <Text style={[ui.label, { color: t.text }]}>Currency</Text>
        <Chips options={CURRENCIES} value={prefs?.currency ?? ''} onChange={(currency) => save({ currency })} label={(c) => c} />
        <Text style={[ui.small, { color: t.textMuted }]}>
          New entries use this currency. Amounts you already saved are not converted.
        </Text>
      </Sheet>
    </SafeAreaView>
  );
}
