import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';
import { UserSummary } from '@/types/api';

const ACCESS_KEY = 'lifeos_access_token';
const REFRESH_KEY = 'lifeos_refresh_token';
const USER_KEY = 'lifeos_user_json';
const OFFLINE_DEMO_KEY = 'lifeos_offline_demo';
const THEME_KEY = 'lifeos_theme';
const SERVER_KEY = 'lifeos_server_url';

interface FocusState {
  activeTaskId: string | null;
  activeTaskTitle: string | null;
  secondsRemaining: number;
  totalSeconds: number;
  running: boolean;
  /** When secondsRemaining was last brought up to date */
  tickedAt: number;
}

interface AppState {
  hydrated: boolean;
  accessToken: string | null;
  refreshToken: string | null;
  user: UserSummary | null;
  offlineDemoMode: boolean;
  themePreference: 'SYSTEM' | 'LIGHT' | 'DARK';
  /** Replaces the server address built into the app */
  serverUrl: string | null;
  quickCaptureOpen: boolean;
  focus: FocusState;

  hydrate: () => Promise<void>;
  setSession: (access: string, refresh: string, user: UserSummary, offlineDemo?: boolean) => Promise<void>;
  clearSession: () => Promise<void>;
  setThemePreference: (theme: 'SYSTEM' | 'LIGHT' | 'DARK') => void;
  setServerUrl: (url: string | null) => void;
  setQuickCaptureOpen: (open: boolean) => void;
  startFocus: (taskId: string, title: string, minutes?: number) => void;
  tickFocus: () => void;
  toggleFocusRunning: () => void;
  stopFocus: () => void;
}

export const useAppStore = create<AppState>((set, get) => ({
  hydrated: false,
  accessToken: null,
  refreshToken: null,
  user: null,
  offlineDemoMode: false,
  themePreference: 'SYSTEM',
  serverUrl: null,
  quickCaptureOpen: false,
  focus: {
    activeTaskId: null,
    activeTaskTitle: null,
    secondsRemaining: 25 * 60,
    totalSeconds: 25 * 60,
    running: false,
    tickedAt: 0,
  },

  hydrate: async () => {
    try {
      const [accessToken, refreshToken, userJson, demoFlag, theme, serverUrl] = await Promise.all([
        SecureStore.getItemAsync(ACCESS_KEY),
        SecureStore.getItemAsync(REFRESH_KEY),
        SecureStore.getItemAsync(USER_KEY),
        SecureStore.getItemAsync(OFFLINE_DEMO_KEY),
        SecureStore.getItemAsync(THEME_KEY),
        SecureStore.getItemAsync(SERVER_KEY),
      ]);
      set({
        hydrated: true,
        accessToken,
        refreshToken,
        user: userJson ? (JSON.parse(userJson) as UserSummary) : null,
        offlineDemoMode: demoFlag === 'true',
        themePreference: theme === 'LIGHT' || theme === 'DARK' ? theme : 'SYSTEM',
        serverUrl: serverUrl || null,
      });
    } catch {
      set({ hydrated: true });
    }
  },

  setSession: async (accessToken, refreshToken, user, offlineDemo = false) => {
    await Promise.all([
      SecureStore.setItemAsync(ACCESS_KEY, accessToken),
      SecureStore.setItemAsync(REFRESH_KEY, refreshToken),
      SecureStore.setItemAsync(USER_KEY, JSON.stringify(user)),
      SecureStore.setItemAsync(OFFLINE_DEMO_KEY, offlineDemo ? 'true' : 'false'),
    ]);
    set({ accessToken, refreshToken, user, offlineDemoMode: offlineDemo });
  },

  clearSession: async () => {
    await Promise.all([
      SecureStore.deleteItemAsync(ACCESS_KEY),
      SecureStore.deleteItemAsync(REFRESH_KEY),
      SecureStore.deleteItemAsync(USER_KEY),
      SecureStore.deleteItemAsync(OFFLINE_DEMO_KEY),
    ]);
    set({ accessToken: null, refreshToken: null, user: null, offlineDemoMode: false });
  },

  setThemePreference: (themePreference) => {
    set({ themePreference });
    SecureStore.setItemAsync(THEME_KEY, themePreference).catch(() => {}); // only the choice is lost on restart
  },
  setServerUrl: (serverUrl) => {
    set({ serverUrl });
    SecureStore.setItemAsync(SERVER_KEY, serverUrl ?? '').catch(() => {}); // only the choice is lost on restart
  },
  setQuickCaptureOpen: (quickCaptureOpen) => set({ quickCaptureOpen }),

  startFocus: (taskId, title, minutes = 25) =>
    set({
      focus: {
        activeTaskId: taskId,
        activeTaskTitle: title,
        secondsRemaining: minutes * 60,
        totalSeconds: minutes * 60,
        running: true,
        tickedAt: Date.now(),
      },
    }),

  tickFocus: () => {
    const { focus } = get();
    if (!focus.running || focus.secondsRemaining <= 0) return;
    const now = Date.now();
    const elapsed = Math.floor((now - focus.tickedAt) / 1000); // more than 1 after the phone was locked
    if (elapsed < 1) return;
    const secondsRemaining = Math.max(0, focus.secondsRemaining - elapsed);
    set({
      focus: { ...focus, secondsRemaining, running: secondsRemaining > 0, tickedAt: focus.tickedAt + elapsed * 1000 },
    });
  },

  toggleFocusRunning: () =>
    set((s) => ({ focus: { ...s.focus, running: !s.focus.running, tickedAt: Date.now() } })),

  stopFocus: () =>
    set({
      focus: {
        activeTaskId: null,
        activeTaskTitle: null,
        secondsRemaining: 25 * 60,
        totalSeconds: 25 * 60,
        running: false,
        tickedAt: 0,
      },
    }),
}));
