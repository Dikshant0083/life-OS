import React, { useState } from 'react';
import { Pressable, Text, TextInput } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { serverAddress } from '@/services/api';
import { useAppStore } from '@/store/useAppStore';
import { useTheme } from '@/theme/useTheme';
import { ui } from '@/theme/styles';
import { Sheet } from '@/components/Sheet';

/** The laptop's Wi-Fi address changes now and then, and an installed app cannot be rebuilt each time. */
export function ServerAddress() {
  const t = useTheme();
  const qc = useQueryClient();
  const setServerUrl = useAppStore((s) => s.setServerUrl);
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState('');
  return (
    <>
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          setValue(serverAddress().replace(/^http:\/\/|\/api\/v1$/g, ''));
          setOpen(true);
        }}
        style={{ minHeight: 44, justifyContent: 'center' }}
      >
        <Text style={[ui.label, { color: t.textMuted, textAlign: 'center' }]}>Server address</Text>
      </Pressable>
      <Sheet visible={open} title="Server address" onClose={() => setOpen(false)}>
        <TextInput
          value={value}
          onChangeText={setValue}
          autoCapitalize="none"
          autoCorrect={false}
          accessibilityLabel="Server address"
          placeholder="192.168.1.48:8090"
          placeholderTextColor={t.textMuted}
          style={[ui.input, { color: t.text, backgroundColor: t.surfaceElevated, borderColor: t.border }]}
        />
        <Text style={[ui.small, { color: t.textMuted }]}>
          Your laptop's Wi-Fi address and port 8090. On the laptop, run ipconfig and look for IPv4 Address. Leave it empty to use
          the address built into the app.
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            const host = value.trim().replace(/\/+$/, '').replace(/\/api\/v1$/, '');
            setServerUrl(host ? `${/^https?:\/\//.test(host) ? '' : 'http://'}${host}/api/v1` : null);
            setOpen(false);
            qc.invalidateQueries();
          }}
          style={[ui.button, { backgroundColor: t.primary }]}
        >
          <Text style={[ui.buttonText, { color: t.onPrimary }]}>Save address</Text>
        </Pressable>
      </Sheet>
    </>
  );
}
