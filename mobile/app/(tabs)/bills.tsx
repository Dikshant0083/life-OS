import React, { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { api } from '@/services/api';
import { useTheme } from '@/theme/useTheme';
import { ui } from '@/theme/styles';
import { dayLabel, enumLabel, formatCurrency, localDate, parseLocalDate } from '@/theme/tokens';
import { BillCategory, BillRecurrence, BillResponse, PaidBill } from '@/types/api';
import { BillPhotos } from '@/components/BillPhotos';
import { BILL_ICONS, BillRow, isSettled } from '@/components/BillRow';
import { Chips, Segmented } from '@/components/Choices';
import { DateField } from '@/components/DateField';
import { Sheet } from '@/components/Sheet';
import { SurfaceCard } from '@/components/SurfaceCard';

const BILL_CATEGORIES: BillCategory[] = [
  'RENT', 'ELECTRICITY', 'INTERNET', 'MOBILE', 'WATER', 'CREDIT_CARD',
  'INSURANCE', 'LOAN_EMI', 'OTT', 'SUBSCRIPTION', 'GYM', 'EDUCATION', 'CUSTOM',
];

const RECURRENCES: BillRecurrence[] = ['ONE_TIME', 'WEEKLY', 'MONTHLY', 'QUARTERLY', 'YEARLY'];
const REMIND_DAYS = ['0', '1', '3', '7'] as const;
const TABS = ['UPCOMING', 'PAID', 'OVERDUE'] as const;

export default function BillsScreen() {
  const t = useTheme();
  const qc = useQueryClient();
  const { add, category: addCategory } = useLocalSearchParams<{ add?: string; category?: BillCategory }>();
  const [tab, setTab] = useState<(typeof TABS)[number]>('UPCOMING');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<BillResponse | null>(null);
  const [selectedBill, setSelectedBill] = useState<BillResponse | null>(null);

  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<BillCategory>('ELECTRICITY');
  const [dueDate, setDueDate] = useState(localDate());
  const [recurrence, setRecurrence] = useState<BillRecurrence>('MONTHLY');
  const [remindDays, setRemindDays] = useState('3');

  const { data } = useQuery({
    queryKey: ['bills'],
    queryFn: api.getBills,
  });

  const { data: payments = [] } = useQuery({
    queryKey: ['bill-payments', selectedBill?.id],
    queryFn: () => api.getBillPayments(selectedBill!.id),
    enabled: Boolean(selectedBill),
  });

  const markPaidMutation = useMutation({
    mutationFn: (id: string) => api.markBillPaid(id),
    onSuccess: () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setSelectedBill(null);
      qc.invalidateQueries({ queryKey: ['bills'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const undoMutation = useMutation({
    mutationFn: (p: PaidBill) => api.undoBillPayment(p.billId, p.id),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['bills'] });
      qc.invalidateQueries({ queryKey: ['bill-payments'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (e) => Alert.alert('Could not undo', e.message),
  });

  const openForm = (bill: BillResponse | null) => {
    saveMutation.reset();
    setEditing(bill);
    setName(bill?.name ?? '');
    setAmount(bill ? String(bill.amount) : '');
    setCategory(bill?.category ?? 'ELECTRICITY');
    setDueDate(bill?.dueDate ?? localDate());
    setRecurrence(bill?.recurrenceFrequency ?? 'MONTHLY');
    setRemindDays(String(bill?.reminderDaysBefore ?? 3));
    setFormOpen(true);
  };

  // iOS cannot open the form while another sheet is still closing
  const openFormAfterClose = (bill: BillResponse | null) => setTimeout(() => openForm(bill), 400);

  useEffect(() => {
    if (!add) return;
    const id = setTimeout(() => {
      openForm(null);
      if (addCategory) setCategory(addCategory);
    }, 400);
    return () => clearTimeout(id);
  }, [add]);

  const saveMutation = useMutation({
    mutationFn: () => {
      const input = {
        name: name.trim(),
        category,
        amount: Number(amount),
        dueDate,
        recurrenceFrequency: recurrence,
        reminderDaysBefore: Number(remindDays),
      };
      return editing ? api.updateBill(editing.id, input) : api.createBill(input);
    },
    onSuccess: () => {
      setFormOpen(false);
      qc.invalidateQueries({ queryKey: ['bills'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.deleteBill(id),
    onSuccess: () => {
      setSelectedBill(null);
      qc.invalidateQueries({ queryKey: ['bills'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (e) => Alert.alert('Could not delete bill', e.message),
  });

  const confirmDelete = (bill: BillResponse) =>
    Alert.alert('Delete bill?', `"${bill.name}" and its payment history will be removed.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteMutation.mutate(bill.id) },
    ]);

  const canSave = Boolean(name.trim()) && Number(amount) > 0 && !saveMutation.isPending;
  const inputStyle = [ui.input, { color: t.text, backgroundColor: t.surfaceElevated, borderColor: t.border }];

  const filtered = (data?.bills || []).filter((b) => b.effectiveStatus === tab);

  return (
    <SafeAreaView style={[ui.safe, { backgroundColor: t.bg }]} edges={['top']}>
      <ScrollView contentContainerStyle={ui.scroll}>
        <View style={ui.row}>
          <Text style={[ui.h1, { color: t.text }]}>Bills</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => openForm(null)}
            style={[ui.addButton, { backgroundColor: t.primary }]}
          >
            <Ionicons name="add" size={20} color={t.onPrimary} />
            <Text style={{ color: t.onPrimary, fontWeight: '700', fontSize: 15 }}>Add bill</Text>
          </Pressable>
        </View>

        <View style={[ui.hero, { backgroundColor: t.hero }]}>
          <Text style={[ui.label, { color: t.onHeroMuted }]}>Still to pay this month</Text>
          <Text style={[ui.figure, { color: t.onHero, fontSize: 40 }]}>
            {formatCurrency(data?.totalUpcoming || 0, data?.currency || 'INR')}
          </Text>
          <Text style={[ui.body, { color: t.onHero }]}>
            {formatCurrency(data?.totalPaidThisMonth || 0, data?.currency || 'INR')} paid this month
          </Text>
          <Text style={[ui.small, { color: t.onHeroMuted }]}>Tracking only. LifeOS never touches your bank.</Text>
        </View>

        <Pressable accessibilityRole="button" onPress={() => router.push('/subscriptions')}>
          <SurfaceCard style={ui.row}>
            <Ionicons name="repeat-outline" size={22} color={t.primary} />
            <Text style={{ flex: 1, color: t.text, fontSize: 16, fontWeight: '600' }}>Subscriptions</Text>
            <Ionicons name="chevron-forward" size={20} color={t.textMuted} />
          </SurfaceCard>
        </Pressable>

        <Segmented options={TABS} value={tab} onChange={setTab} />

        {tab === 'PAID' && Boolean(data?.payments.length) ? (
          <SurfaceCard style={{ paddingVertical: 4 }}>
            {data!.payments.map((p, i) => (
              <View key={p.id} style={[styles.payment, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.border }]}>
                <Ionicons name={BILL_ICONS[p.category] ?? 'receipt-outline'} size={20} color={t.mint} />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: t.text, fontSize: 16, fontWeight: '600' }}>{p.name}</Text>
                  <Text style={[ui.small, { color: t.textMuted }]}>Paid {dayLabel(localDate(new Date(p.paidAt)))}</Text>
                </View>
                <Text style={[ui.figure, { color: t.text, fontSize: 16 }]}>{formatCurrency(p.amountPaid, p.currency)}</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Undo payment of ${p.name}`}
                  disabled={undoMutation.isPending}
                  onPress={() => undoMutation.mutate(p)}
                  style={styles.undo}
                >
                  <Text style={[ui.label, { color: t.primary }]}>Undo</Text>
                </Pressable>
              </View>
            ))}
          </SurfaceCard>
        ) : filtered.length === 0 ? (
          <SurfaceCard>
            <Text style={[ui.body, { color: t.textMuted, textAlign: 'center', paddingVertical: 20 }]}>
              No {tab.toLowerCase()} bills.
            </Text>
          </SurfaceCard>
        ) : (
          filtered.map((bill) => (
            <BillRow
              key={bill.id}
              bill={bill}
              onPress={() => setSelectedBill(bill)}
              onPay={() => markPaidMutation.mutate(bill.id)}
            />
          ))
        )}
      </ScrollView>

      {/* Bill detail and payment history */}
      <Sheet visible={Boolean(selectedBill)} title={selectedBill?.name ?? ''} onClose={() => setSelectedBill(null)}>
        {selectedBill && (
          <>
            <View>
              <Text style={[ui.figure, { fontSize: 36, color: t.text }]}>
                {formatCurrency(selectedBill.amount, selectedBill.currency)}
              </Text>
              <Text style={[ui.body, { color: t.textMuted }]}>
                Due {dayLabel(selectedBill.dueDate)} · {enumLabel(selectedBill.recurrenceFrequency)} ·{' '}
                {enumLabel(selectedBill.category)}
              </Text>
            </View>
            <BillPhotos billId={selectedBill.id} />
            <Text style={[ui.section, { color: t.text }]}>Payment history</Text>
            {payments.length === 0 ? (
              <Text style={[ui.body, { color: t.textMuted }]}>No payments yet.</Text>
            ) : (
              payments.map((p) => (
                <View key={p.id} style={ui.row}>
                  <Text style={[ui.body, { color: t.text }]}>{dayLabel(localDate(new Date(p.paidAt)))}</Text>
                  <Text style={[ui.body, ui.figure, { color: t.mint }]}>{formatCurrency(p.amountPaid, p.currency)}</Text>
                </View>
              ))
            )}
            {selectedBill.effectiveStatus !== 'PAID' && (
              <Pressable
                accessibilityRole="button"
                onPress={() => markPaidMutation.mutate(selectedBill.id)}
                style={[ui.button, { backgroundColor: t.primary }]}
              >
                <Text style={[ui.buttonText, { color: t.onPrimary }]}>{isSettled(selectedBill) ? 'Pay the next one early' : 'Mark as paid'}</Text>
              </Pressable>
            )}
            <View style={{ flexDirection: 'row' }}>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setSelectedBill(null);
                  openFormAfterClose(selectedBill);
                }}
                style={[ui.button, { flex: 1 }]}
              >
                <Text style={[ui.buttonText, { color: t.primary }]}>Edit bill</Text>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={() => confirmDelete(selectedBill)} style={[ui.button, { flex: 1 }]}>
                <Text style={[ui.buttonText, { color: t.red }]}>Delete bill</Text>
              </Pressable>
            </View>
          </>
        )}
      </Sheet>

      <Sheet visible={formOpen} title={editing ? 'Edit bill' : 'New bill'} onClose={() => setFormOpen(false)}>
        <TextInput
          value={name}
          onChangeText={setName}
          accessibilityLabel="Bill name"
          placeholder="Name, such as Airtel Fiber"
          placeholderTextColor={t.textMuted}
          style={inputStyle}
        />
        <TextInput
          value={amount}
          onChangeText={setAmount}
          accessibilityLabel="Amount"
          keyboardType="decimal-pad"
          placeholder="Amount"
          placeholderTextColor={t.textMuted}
          style={inputStyle}
        />
        <Text style={[ui.label, { color: t.text }]}>Due date</Text>
        <DateField value={parseLocalDate(dueDate)} onChange={(d) => d && setDueDate(localDate(d))} />
        <Text style={[ui.label, { color: t.text }]}>Repeats</Text>
        <Chips options={RECURRENCES} value={recurrence} onChange={setRecurrence} />
        <Text style={[ui.label, { color: t.text }]}>Remind me</Text>
        <Chips<string>
          options={REMIND_DAYS}
          value={remindDays}
          onChange={setRemindDays}
          label={(d) => (d === '0' ? 'On the day' : d === '1' ? '1 day before' : `${d} days before`)}
        />
        <Text style={[ui.label, { color: t.text }]}>Type</Text>
        <Chips options={BILL_CATEGORIES} value={category} onChange={setCategory} />
        {saveMutation.error && <Text style={[ui.label, { color: t.red }]}>{saveMutation.error.message}</Text>}
        <Pressable
          accessibilityRole="button"
          disabled={!canSave}
          onPress={() => saveMutation.mutate()}
          style={[ui.button, { backgroundColor: t.primary, opacity: canSave ? 1 : 0.45 }]}
        >
          <Text style={[ui.buttonText, { color: t.onPrimary }]}>
            {saveMutation.isPending ? 'Saving...' : editing ? 'Save changes' : 'Save bill'}
          </Text>
        </Pressable>
      </Sheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  payment: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 6 },
  undo: { minHeight: 44, justifyContent: 'center', paddingLeft: 4 },
});
