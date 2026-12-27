import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAppStore } from '@/store/useAppStore';
import { useTheme } from '@/theme/useTheme';
import { api } from '@/services/api';
import { isFirebaseConfigured, signInWithFirebaseEmail } from '@/services/firebase';
import { ui } from '@/theme/styles';
import { Segmented } from '@/components/Choices';
import { ServerAddress } from '@/components/ServerAddress';

const MODES = ['EMAIL', 'TEST_USER'] as const;

export default function AuthWelcomeScreen() {
  const t = useTheme();
  const user = useAppStore((s) => s.user);
  const setSession = useAppStore((s) => s.setSession);

  const [mode, setMode] = useState<(typeof MODES)[number]>('EMAIL');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isRegister, setIsRegister] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      router.replace('/(tabs)');
    }
  }, [user]);

  const handleFirebaseTestLogin = async () => {
    setError(null);
    setLoading(true);
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      let idToken: string | null = null;
      if (isFirebaseConfigured) {
        idToken = await signInWithFirebaseEmail(email.trim(), password);
      }
      const { auth, offlineDemo } = await api.loginFirebaseTestUser(email.trim(), fullName.trim(), idToken);
      await setSession(auth.accessToken, auth.refreshToken, auth.user, offlineDemo);
      router.replace('/(tabs)');
    } catch (e: any) {
      setError(e?.message || 'Unable to sign in');
    } finally {
      setLoading(false);
    }
  };

  const handleEmailAuth = async () => {
    setError(null);
    setLoading(true);
    try {
      const auth = isRegister
        ? await api.register(fullName.trim(), email.trim(), password)
        : await api.login(email.trim(), password);
      await setSession(auth.accessToken, auth.refreshToken, auth.user, false);
      router.replace('/(tabs)');
      if (isRegister) {
        router.push({
          pathname: '/verify-code',
          params: { mode: 'VERIFY', email: auth.user.email, devCode: auth.devVerificationCode ?? '' },
        });
      }
    } catch (e: any) {
      setError(e?.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: t.bg }]}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <View style={[ui.hero, styles.hero, { backgroundColor: t.hero }]}>
            <View style={[styles.mark, { backgroundColor: t.accent }]}>
              <Ionicons name="checkmark" size={30} color={t.onAccent} />
            </View>
            <Text style={[styles.heroTitle, { color: t.onHero }]}>LifeOS</Text>
            <Text style={[ui.body, { color: t.onHero }]}>Your tasks, bills and calendar in one place.</Text>
          </View>

          <Segmented options={MODES} value={mode} onChange={setMode} />

          <View style={[styles.card, { backgroundColor: t.surface }]}>
            {(mode === 'TEST_USER' || isRegister) && (
              <View style={styles.field}>
                <Text style={[ui.label, { color: t.text }]}>Your name</Text>
                <TextInput
                  value={fullName}
                  onChangeText={setFullName}
                  placeholder="Your name"
                  placeholderTextColor={t.textMuted}
                  style={[ui.input, { color: t.text, backgroundColor: t.surfaceElevated, borderColor: t.border }]}
                />
              </View>
            )}

            <View style={styles.field}>
              <Text style={[ui.label, { color: t.text }]}>Email</Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
                placeholder="you@example.com"
                placeholderTextColor={t.textMuted}
                style={[ui.input, { color: t.text, backgroundColor: t.surfaceElevated, borderColor: t.border }]}
              />
            </View>

            <View style={styles.field}>
              <Text style={[ui.label, { color: t.text }]}>
                Password
              </Text>
              <TextInput
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                placeholder="••••••••"
                placeholderTextColor={t.textMuted}
                style={[ui.input, { color: t.text, backgroundColor: t.surfaceElevated, borderColor: t.border }]}
              />
            </View>

            {error && <Text style={[ui.label, { color: t.red }]}>{error}</Text>}

            <Pressable
              accessibilityRole="button"
              disabled={loading}
              onPress={mode === 'TEST_USER' ? handleFirebaseTestLogin : handleEmailAuth}
              style={[ui.button, { backgroundColor: t.primary, marginTop: 4 }]}
            >
                {loading ? (
                  <ActivityIndicator color={t.onPrimary} />
                ) : (
                  <Text style={[ui.buttonText, { color: t.onPrimary }]}>
                    {mode === 'TEST_USER'
                      ? 'Continue as test user'
                      : isRegister
                        ? 'Create account'
                        : 'Sign in'}
                  </Text>
                )}
            </Pressable>

            {mode === 'EMAIL' && (
              <Pressable onPress={() => setIsRegister((v) => !v)} style={{ paddingTop: 6 }}>
                <Text style={[styles.switchLink, { color: t.primary }]}>
                  {isRegister ? 'Already have an account? Sign in' : 'New to LifeOS? Create an account'}
                </Text>
              </Pressable>
            )}
            {mode === 'EMAIL' && !isRegister && (
              <Pressable
                onPress={() => router.push({ pathname: '/verify-code', params: { mode: 'RESET', email: email.trim() } })}
                style={{ paddingTop: 6 }}
              >
                <Text style={[styles.switchLink, { color: t.textMuted }]}>Forgot password?</Text>
              </Pressable>
            )}
          </View>
          <ServerAddress />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { padding: 18, gap: 16 },
  hero: { paddingTop: 48, paddingBottom: 28 },
  mark: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  heroTitle: { fontSize: 44, fontWeight: '700', letterSpacing: -1 },
  card: { padding: 18, borderRadius: 24, gap: 14 },
  field: { gap: 6 },
  switchLink: { textAlign: 'center', fontSize: 15, fontWeight: '600', paddingVertical: 6 },
});
