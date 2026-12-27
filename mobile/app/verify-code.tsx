import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/services/api';
import { useTheme } from '@/theme/useTheme';
import { ui } from '@/theme/styles';

/** Enter an emailed code, either to verify the address (VERIFY) or to set a new password (RESET). */
export default function VerifyCodeScreen() {
  const t = useTheme();
  const qc = useQueryClient();
  const params = useLocalSearchParams<{ mode: 'VERIFY' | 'RESET'; email?: string; devCode?: string }>();
  const isReset = params.mode === 'RESET';

  const [email, setEmail] = useState(params.email ?? '');
  const [code, setCode] = useState(params.devCode ?? '');
  const [password, setPassword] = useState('');

  const sendMutation = useMutation({
    mutationFn: () => (isReset ? api.forgotPassword(email.trim()) : api.resendVerification(email.trim())),
    // Only a dev backend without SMTP returns the code
    onSuccess: (devCode) => {
      if (devCode) setCode(devCode);
    },
  });

  const submitMutation = useMutation({
    mutationFn: () =>
      isReset ? api.resetPassword(email.trim(), code.trim(), password) : api.verifyEmail(email.trim(), code.trim()),
    onSuccess: () => {
      if (isReset) return; // stay to show the confirmation
      qc.invalidateQueries({ queryKey: ['profile'] });
      router.back();
    },
  });

  const canSubmit =
    /^\d{6}$/.test(code.trim()) && Boolean(email.trim()) && (!isReset || password.length >= 8) && !submitMutation.isPending;
  const error = submitMutation.error ?? sendMutation.error;
  const inputStyle = [ui.input, { color: t.text, backgroundColor: t.surface, borderColor: t.border }];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <Text style={[ui.h1, { color: t.text }]}>{isReset ? 'Reset password' : 'Verify your email'}</Text>

          {isReset && submitMutation.isSuccess ? (
            <Text style={{ color: t.mint, fontWeight: '700' }}>Password updated. You can sign in with it now.</Text>
          ) : (
            <>
              <Text style={{ color: t.textMuted, lineHeight: 20 }}>
                {isReset
                  ? 'We will email you a 6-digit code. Enter it with your new password.'
                  : 'Enter the 6-digit code we emailed you. It expires after 15 minutes.'}
              </Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                editable={isReset}
                accessibilityLabel="Email"
                autoCapitalize="none"
                keyboardType="email-address"
                placeholder="you@example.com"
                placeholderTextColor={t.textMuted}
                style={inputStyle}
              />
              <Pressable
                accessibilityRole="button"
                disabled={!email.trim() || sendMutation.isPending}
                onPress={() => sendMutation.mutate()}
              >
                <Text style={{ color: t.primary, fontWeight: '700' }}>
                  {sendMutation.isPending ? 'Sending...' : sendMutation.isSuccess ? 'Code sent. Send again' : 'Send code'}
                </Text>
              </Pressable>
              <TextInput
                value={code}
                onChangeText={setCode}
                accessibilityLabel="6-digit code"
                keyboardType="number-pad"
                maxLength={6}
                placeholder="6-digit code"
                placeholderTextColor={t.textMuted}
                style={inputStyle}
              />
              {isReset && (
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  accessibilityLabel="New password"
                  secureTextEntry
                  placeholder="New password (at least 8 characters)"
                  placeholderTextColor={t.textMuted}
                  style={inputStyle}
                />
              )}
              {error && <Text style={{ color: t.red, fontWeight: '600' }}>{error.message}</Text>}
              <Pressable
                accessibilityRole="button"
                disabled={!canSubmit}
                onPress={() => submitMutation.mutate()}
                style={[ui.button, { backgroundColor: t.primary, opacity: canSubmit ? 1 : 0.5 }]}
              >
                <Text style={[ui.buttonText, { color: t.onPrimary }]}>
                  {submitMutation.isPending ? 'Please wait...' : isReset ? 'Update password' : 'Verify'}
                </Text>
              </Pressable>
            </>
          )}

          <Pressable accessibilityRole="button" onPress={() => router.back()} style={{ alignItems: 'center', padding: 8 }}>
            <Text style={{ color: t.textMuted, fontWeight: '600' }}>{isReset ? 'Back to sign in' : 'Later'}</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 22, paddingTop: 32, gap: 14 },
});
