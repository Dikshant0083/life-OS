import React, { useEffect } from 'react';
import { ActivityIndicator, AppState, StyleSheet, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { focusManager, MutationCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useAppStore } from '@/store/useAppStore';
import { useTheme } from '@/theme/useTheme';
import { QuickCaptureModal } from '@/components/QuickCaptureModal';
import { logFocusSessions } from '@/services/focusLog';
import { scheduleReminders } from '@/services/notifications';
import { watchPlacesOf } from '@/services/places';
import { forgetScreens, KEEP_SCREENS, restoreScreens, saveScreens } from '@/services/savedScreens';
import { syncSms } from '@/services/smsExpenses';
import { device } from '../modules/lifeos-device';

const updateReminders = () =>
  scheduleReminders()
    .then(() => void queryClient.invalidateQueries({ queryKey: ['notifications'] }))
    .catch((e) => console.warn('Reminders will be updated later:', e));

let changed: ReturnType<typeof setTimeout>;

const queryClient: QueryClient = new QueryClient({
  // Any saved change can add, move or remove a reminder; quick changes in a row count as one
  mutationCache: new MutationCache({
    onSuccess: () => {
      clearTimeout(changed);
      const { user, offlineDemoMode } = useAppStore.getState();
      if (user && !offlineDemoMode) changed = setTimeout(updateReminders, 500);
    },
  }),
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 20_000,
      gcTime: KEEP_SCREENS, // the default forgets a closed screen after 5 minutes, and then its saved copy too
    },
  },
});

export default function RootLayout() {
  const hydrate = useAppStore((s) => s.hydrate);
  const hydrated = useAppStore((s) => s.hydrated);
  const userId = useAppStore((s) => (s.offlineDemoMode ? undefined : s.user?.id));
  const accountId = useAppStore((s) => s.user?.id);
  const theme = useTheme();

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  useEffect(logFocusSessions, []);

  useEffect(() => {
    if (!hydrated) return;
    if (!accountId) device?.setWidget(null); // signed out: the home screen must not keep showing their tasks
    watchPlacesOf(accountId).catch((e) => console.warn('Place reminders are off:', e));
  }, [hydrated, accountId]);

  useEffect(() => {
    if (!hydrated) return;
    if (!userId) return void forgetScreens();
    restoreScreens(queryClient, userId);
    const refresh = () => {
      updateReminders();
      syncSms()
        .then((added) => void (added > 0 && queryClient.invalidateQueries({ queryKey: ['expenses'] })))
        .catch((e) => console.warn('Bank messages will be read later:', e));
    };
    refresh();
    const sub = AppState.addEventListener('change', (state) => {
      focusManager.setFocused(state === 'active'); // the open screens update when you come back
      if (state === 'active') {
        refresh();
        // Android forgets the places when Location is switched off
        watchPlacesOf(userId).catch((e) => console.warn('Place reminders are off:', e));
      } else if (useAppStore.getState().user) saveScreens(queryClient, userId);
    });
    return () => sub.remove();
  }, [hydrated, userId]);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <KeyboardProvider>
        <QueryClientProvider client={queryClient}>
          <StatusBar style={theme.mode === 'DARK' ? 'light' : 'dark'} />
          <Stack screenOptions={{ headerShown: false, animation: 'fade' }}>
            <Stack.Screen name="welcome" />
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="verify-code" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
            <Stack.Screen name="assistant" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
          </Stack>
          <QuickCaptureModal />
          {/* Covers the navigator instead of replacing it: redirecting before it mounts crashes the app */}
          {!hydrated && (
            <View
              style={[StyleSheet.absoluteFill, { backgroundColor: theme.bg, alignItems: 'center', justifyContent: 'center' }]}
            >
              <ActivityIndicator color={theme.primary} size="large" />
            </View>
          )}
        </QueryClientProvider>
        </KeyboardProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
