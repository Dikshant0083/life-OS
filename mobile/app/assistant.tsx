import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { device } from '../modules/lifeos-device';
import { api } from '@/services/api';
import { useTheme } from '@/theme/useTheme';
import { ui } from '@/theme/styles';
import { ProposalDto } from '@/types/api';
import { SurfaceCard } from '@/components/SurfaceCard';
import { Pill } from '@/components/Pill';

interface ChatBubble {
  id: string;
  role: 'USER' | 'ASSISTANT';
  text: string;
  proposals?: ProposalDto[];
  quickReplies?: string[];
}

const SUGGESTIONS = [
  'Remind me to pay rent ₹18500 on the 5th of every month',
  'Schedule 2 hours of Java study tomorrow',
  'Kal subah 8 baje doodh lena yaad dilana',
  'Plan my day',
  'Which bills are due this week?',
];

export default function AiAssistantModal() {
  const t = useTheme();
  const qc = useQueryClient();
  const [input, setInput] = useState('');
  const list = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const showLatest = () => list.current?.scrollToEnd();
  const [convId, setConvId] = useState<string | undefined>();
  const [remaining, setRemaining] = useState<number>(100);
  const [messages, setMessages] = useState<ChatBubble[]>([
    {
      id: 'welcome',
      role: 'ASSISTANT',
      text: 'Hi! Tell me a task, bill reminder, or ask me to plan your day. Any changes will show a Preview Card for your approval first.',
      quickReplies: SUGGESTIONS,
    },
  ]);

  const sendMutation = useMutation({
    mutationFn: (msg: string) => api.aiChat(msg, convId),
    onSuccess: (res) => {
      setConvId(res.conversationId);
      setRemaining(res.remainingDailyPrompts);
      setMessages((prev) => [
        ...prev,
        {
          id: `ai-${Date.now()}`,
          role: 'ASSISTANT',
          text: res.assistantReply,
          proposals: res.proposals,
          quickReplies: res.quickReplies,
        },
      ]);
    },
  });

  const confirmMutation = useMutation({
    mutationFn: (proposalId: string) => api.confirmProposal(proposalId),
    onSuccess: (updated) => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setMessages((prev) =>
        prev.map((m) => ({
          ...m,
          proposals: m.proposals?.map((p) => (p.id === updated.id ? { ...p, status: 'CONFIRMED' } : p)),
        }))
      );
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      qc.invalidateQueries({ queryKey: ['tasks'] });
      qc.invalidateQueries({ queryKey: ['bills'] });
    },
  });

  const handleSend = (text?: string) => {
    const clean = (text ?? input).trim();
    if (!clean || sendMutation.isPending) return;
    if (!text) setInput('');
    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: 'USER', text: clean }]);
    sendMutation.mutate(clean);
  };

  const listenMutation = useMutation({
    mutationFn: () => device!.listen('Say it in English or Hinglish'),
    onSuccess: (words) => words && handleSend(words),
  });
  const { listen } = useLocalSearchParams<{ listen?: string }>();
  useEffect(() => {
    if (listen && device) listenMutation.mutate();
  }, [listen]);
  const error = sendMutation.error ?? confirmMutation.error ?? listenMutation.error;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: t.bg }]}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <View style={[styles.header, { borderBottomColor: t.border }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={[styles.aiIcon, { backgroundColor: t.accent }]}>
              <Ionicons name="sparkles" size={20} color={t.onAccent} />
            </View>
            <View>
              <Text style={{ color: t.text, fontWeight: '700', fontSize: 20 }}>Assistant</Text>
              <Text style={{ color: t.textMuted, fontSize: 13 }}>{remaining} messages left today</Text>
            </View>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" hitSlop={12} onPress={() => router.back()}>
            <Ionicons name="close" size={24} color={t.textMuted} />
          </Pressable>
        </View>

        <ScrollView
          ref={list}
          contentContainerStyle={styles.chatList}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={showLatest}
          onLayout={showLatest} // the keyboard makes the list shorter
        >
          {messages.map((m) => (
            <View key={m.id} style={{ gap: 8 }}>
              <View
                style={[
                  styles.bubble,
                  m.role === 'USER'
                    ? { alignSelf: 'flex-end', backgroundColor: t.primary }
                    : { alignSelf: 'flex-start', backgroundColor: t.surface },
                ]}
              >
                <Text style={{ color: m.role === 'USER' ? t.onPrimary : t.text, fontSize: 16, lineHeight: 23 }}>
                  {m.text}
                </Text>
              </View>

              {m.proposals?.map((p) => (
                <SurfaceCard key={p.id} style={{ gap: 12 }}>
                    <Pill label={p.status === 'CONFIRMED' ? 'Saved' : 'Check before saving'} bg={p.status === 'CONFIRMED' ? t.mintSoft : t.amberSoft} color={p.status === 'CONFIRMED' ? t.mint : t.amber} />
                  <Text style={{ color: t.text, fontSize: 17, fontWeight: '600' }}>{p.summaryText}</Text>
                  {p.status === 'PENDING_APPROVAL' && (
                    <Pressable
                      onPress={() => confirmMutation.mutate(p.id)}
                      accessibilityRole="button"
                      style={[ui.button, { backgroundColor: t.primary }]}
                    >
                      <Text style={[ui.buttonText, { color: t.onPrimary }]}>Approve and save</Text>
                    </Pressable>
                  )}
                </SurfaceCard>
              ))}

              {m.quickReplies && m.quickReplies.length > 0 && (
                <View style={styles.chipsWrap}>
                  {m.quickReplies.map((q) => (
                    <Pressable
                      key={q}
                      onPress={() => handleSend(q)}
                      accessibilityRole="button"
                      style={[styles.qChip, { backgroundColor: t.primarySoft }]}
                    >
                      <Text style={{ color: t.primary, fontSize: 14, fontWeight: '600' }}>{q}</Text>
                    </Pressable>
                  ))}
                </View>
              )}
            </View>
          ))}
          {error && <Text style={{ color: t.red, fontSize: 14, fontWeight: '600' }}>{error.message}</Text>}
          {sendMutation.isPending && <ActivityIndicator color={t.primary} style={{ alignSelf: 'flex-start' }} />}
        </ScrollView>

        <View style={[styles.composer, { borderTopColor: t.border, backgroundColor: t.surface }]}>
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder="Remind me to..."
            placeholderTextColor={t.textMuted}
            style={[styles.input, { color: t.text, backgroundColor: t.surfaceElevated }]}
            onSubmitEditing={() => handleSend()}
          />
          {device && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Speak"
              onPress={() => listenMutation.mutate()}
              style={[styles.sendBtn, { backgroundColor: t.accent }]}
            >
              <Ionicons name="mic" size={22} color={t.onAccent} />
            </Pressable>
          )}
          <Pressable accessibilityRole="button" accessibilityLabel="Send" onPress={() => handleSend()} style={[styles.sendBtn, { backgroundColor: t.primary }]}>
            <Ionicons name="arrow-up" size={22} color={t.onPrimary} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  aiIcon: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  chatList: { padding: 16, gap: 14 },
  bubble: { maxWidth: '88%', paddingHorizontal: 16, paddingVertical: 12, borderRadius: 20 },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  qChip: { maxWidth: '100%', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 20 },
  composer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  input: { flex: 1, borderRadius: 22, paddingHorizontal: 16, minHeight: 44, fontSize: 16 },
  sendBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
