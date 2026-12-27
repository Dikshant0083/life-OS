import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { device } from '../modules/lifeos-device';
import { api } from '@/services/api';
import { isSmsOn, readSmsMonth, syncSms, turnSmsOff, turnSmsOn } from '@/services/smsExpenses';
import { useTheme } from '@/theme/useTheme';
import { ui } from '@/theme/styles';
import { dayLabel, enumLabel, formatCurrency, localDate, parseLocalDate, validAmount } from '@/theme/tokens';
import { ExpenseResponse, ReceivedCategory, SpentCategory } from '@/types/api';
import { Chips, Segmented } from '@/components/Choices';
import { DateField } from '@/components/DateField';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Sheet } from '@/components/Sheet';
import { SurfaceCard } from '@/components/SurfaceCard';

type Direction = ExpenseResponse['direction'];
type Category = ExpenseResponse['category'];

const CATEGORIES: { SPENT: SpentCategory[]; RECEIVED: ReceivedCategory[] } = {
  SPENT: ['FOOD', 'GROCERIES', 'TRAVEL', 'SHOPPING', 'BILLS', 'HEALTH', 'ENTERTAINMENT', 'EDUCATION', 'OTHER'],
  RECEIVED: ['SALARY', 'TRANSFER', 'REFUND', 'OTHER'],
};

const ICONS: Record<Category, React.ComponentProps<typeof Ionicons>['name']> = {
  FOOD: 'restaurant-outline',
  GROCERIES: 'basket-outline',
  TRAVEL: 'bus-outline',
  SHOPPING: 'bag-outline',
  BILLS: 'receipt-outline',
  HEALTH: 'medkit-outline',
  ENTERTAINMENT: 'film-outline',
  EDUCATION: 'school-outline',
  SALARY: 'briefcase-outline',
  TRANSFER: 'swap-horizontal-outline',
  REFUND: 'return-down-back-outline',
  OTHER: 'ellipsis-horizontal-outline',
};

export default function ExpensesScreen() {
  const t = useTheme();
  const qc = useQueryClient();
  const { add } = useLocalSearchParams<{ add?: string }>();
  const thisMonth = localDate().slice(0, 7);
  const [month, setMonth] = useState(thisMonth);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ExpenseResponse | null>(null);
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [budgetText, setBudgetText] = useState('');

  const [direction, setDirection] = useState<Direction>('SPENT');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<Category>('FOOD');
  const [note, setNote] = useState('');
  const [spentOn, setSpentOn] = useState(localDate());

  const { data, error, refetch } = useQuery({ queryKey: ['expenses', month], queryFn: () => api.getExpenses(month) });

  const changed = () => qc.invalidateQueries({ queryKey: ['expenses'] });

  const saveMutation = useMutation({
    mutationFn: () =>
      api.saveExpense({ direction, amount: Number(amount), category, note: note.trim() || undefined, spentOn }, editing?.id),
    onSuccess: () => {
      setFormOpen(false);
      setMonth(spentOn.slice(0, 7)); // show it, even when it belongs to another month
      changed();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.deleteExpense(id),
    onSuccess: () => {
      setFormOpen(false);
      changed();
    },
    onError: (e) => Alert.alert('Could not delete', e.message),
  });

  const [smsOn, setSmsOn] = useState(isSmsOn);
  const smsMutation = useMutation({
    mutationFn: async () => {
      if (!isSmsOn() && !(await turnSmsOn())) {
        Alert.alert(
          'Messages are not allowed',
          'Open App info, tap the three dots at the top and choose Allow restricted settings. Then open Permissions and allow SMS.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Open App info', onPress: () => Linking.openSettings() },
          ],
        );
        return;
      }
      setSmsOn(true);
      return syncSms();
    },
    onSettled: changed, // some may be saved even when the connection was lost halfway
  });

  const oldMonthMutation = useMutation({ mutationFn: () => readSmsMonth(month), onSettled: changed });

  const budgetMutation = useMutation({
    mutationFn: (value: number | null) => api.setBudget(value),
    onSuccess: () => {
      setBudgetOpen(false);
      changed();
    },
  });

  const openForm = (e: ExpenseResponse | null) => {
    saveMutation.reset();
    setEditing(e);
    setDirection(e?.direction ?? 'SPENT');
    setAmount(e ? String(e.amount) : '');
    setCategory(e?.category ?? 'FOOD');
    setNote(e?.note ?? '');
    setSpentOn(e?.spentOn ?? localDate());
    setFormOpen(true);
  };

  useEffect(() => {
    if (!add) return;
    const id = setTimeout(() => openForm(null), 400); // iOS cannot open the form while the + menu is still closing
    return () => clearTimeout(id);
  }, [add]);

  const first = parseLocalDate(`${month}-01`);
  const moveMonth = (by: number) => {
    oldMonthMutation.reset();
    setMonth(localDate(new Date(first.getFullYear(), first.getMonth() + by, 1)).slice(0, 7));
  };

  const currency = data?.currency ?? 'INR';
  const spent = data?.spent ?? 0;
  const budget = data?.budget ?? null;
  const byCategory = CATEGORIES.SPENT.map((c) => ({
    category: c,
    total: (data?.expenses ?? []).reduce((acc, e) => acc + (e.direction === 'SPENT' && e.category === c ? e.amount : 0), 0),
  }))
    .filter((c) => c.total > 0)
    .sort((a, b) => b.total - a.total);

  const canSave = validAmount(amount) && !saveMutation.isPending;
  const inputStyle = [ui.input, { color: t.text, backgroundColor: t.surfaceElevated, borderColor: t.border }];

  return (
    <SafeAreaView style={[ui.safe, { backgroundColor: t.bg }]}>
      <ScrollView contentContainerStyle={[ui.scroll, { paddingBottom: 40 }]}>
        <ScreenHeader title="Expenses">
          <Pressable accessibilityRole="button" onPress={() => openForm(null)} style={[ui.addButton, { backgroundColor: t.primary }]}>
            <Ionicons name="add" size={20} color={t.onPrimary} />
            <Text style={{ color: t.onPrimary, fontWeight: '700', fontSize: 15 }}>Add</Text>
          </Pressable>
        </ScreenHeader>

        <View style={ui.row}>
          <Pressable accessibilityRole="button" accessibilityLabel="Previous month" onPress={() => moveMonth(-1)} style={styles.arrow}>
            <Ionicons name="chevron-back" size={22} color={t.primary} />
          </Pressable>
          <Text style={{ color: t.text, fontSize: 17, fontWeight: '700' }}>
            {first.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
          </Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Next month" onPress={() => moveMonth(1)} style={styles.arrow}>
            <Ionicons name="chevron-forward" size={22} color={t.primary} />
          </Pressable>
        </View>

        {!data && !error && <ActivityIndicator color={t.primary} />}
        {!data && error && (
          <SurfaceCard style={{ backgroundColor: t.redSoft }}>
            <Text style={[ui.label, { color: t.red }]}>Could not load expenses. {error.message}</Text>
            <Pressable accessibilityRole="button" onPress={() => refetch()} style={ui.button}>
              <Text style={[ui.buttonText, { color: t.red }]}>Try again</Text>
            </Pressable>
          </SurfaceCard>
        )}

        {data && (
          <>
            <View style={[ui.hero, { backgroundColor: t.hero }]}>
              <Text style={[ui.label, { color: t.onHeroMuted }]}>Spent</Text>
              <Text style={[ui.figure, { color: t.onHero, fontSize: 40 }]}>{formatCurrency(spent, currency)}</Text>
              <Text style={[ui.body, { color: t.onHero }]}>{formatCurrency(data.received, currency)} received</Text>
              {budget !== null && (
                <>
                  <View style={styles.track}>
                    <View style={[styles.fill, { backgroundColor: t.accent, width: `${Math.min(100, (spent / budget) * 100)}%` }]} />
                  </View>
                  <Text style={[ui.body, { color: t.onHero }]}>
                    {spent > budget
                      ? `${formatCurrency(spent - budget, currency)} over your ${formatCurrency(budget, currency)} budget`
                      : `${formatCurrency(budget - spent, currency)} left of ${formatCurrency(budget, currency)}`}
                  </Text>
                </>
              )}
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  budgetMutation.reset();
                  setBudgetText(budget === null ? '' : String(budget));
                  setBudgetOpen(true);
                }}
                style={styles.budgetButton}
              >
                <Text style={[ui.label, { color: t.accent }]}>{budget === null ? 'Set a monthly budget' : 'Change budget'}</Text>
              </Pressable>
            </View>

            {device && (
              <SurfaceCard style={{ gap: 8 }}>
                <Text style={[ui.section, { color: t.text, marginTop: 0 }]}>
                  {smsOn ? 'UPI and bank payments are tracked' : 'Track UPI and bank payments'}
                </Text>
                <Text style={[ui.body, { color: t.textMuted }]}>
                  {smsOn
                    ? 'New bank messages are read when you open LifeOS. Tap an entry to correct or delete it.'
                    : 'LifeOS can read the SMS your bank sends and add each payment here. Messages stay on this phone; only the amount, name and date are saved to your account.'}
                </Text>
                {smsMutation.error && <Text style={[ui.label, { color: t.red }]}>{smsMutation.error.message}</Text>}
                {smsMutation.data !== undefined && (
                  <Text style={[ui.label, { color: t.primary }]}>
                    {smsMutation.data === 0 ? 'No new payments found' : `${smsMutation.data} ${smsMutation.data === 1 ? 'payment' : 'payments'} read`}
                  </Text>
                )}
                <View style={{ flexDirection: 'row', gap: 20 }}>
                  <Pressable accessibilityRole="button" disabled={smsMutation.isPending} onPress={() => smsMutation.mutate()} style={styles.budgetButton}>
                    <Text style={[ui.label, { color: t.primary }]}>{smsMutation.isPending ? 'Reading...' : smsOn ? 'Check now' : 'Turn on'}</Text>
                  </Pressable>
                  {smsOn && (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => {
                        turnSmsOff();
                        setSmsOn(false);
                        smsMutation.reset();
                      }}
                      style={styles.budgetButton}
                    >
                      <Text style={[ui.label, { color: t.textMuted }]}>Turn off</Text>
                    </Pressable>
                  )}
                </View>
              </SurfaceCard>
            )}

            {device && smsOn && month < thisMonth && (
              <SurfaceCard style={{ gap: 8 }}>
                <Text style={[ui.body, { color: t.textMuted }]}>Tracking started with the month you turned it on. You can add this older month too.</Text>
                {oldMonthMutation.error && <Text style={[ui.label, { color: t.red }]}>{oldMonthMutation.error.message}</Text>}
                {oldMonthMutation.data !== undefined && !oldMonthMutation.isPending && (
                  <Text style={[ui.label, { color: t.primary }]}>
                    {oldMonthMutation.data === 0 ? 'No bank payments found in the messages of this month' : `${oldMonthMutation.data} ${oldMonthMutation.data === 1 ? 'payment' : 'payments'} read`}
                  </Text>
                )}
                <Pressable
                  accessibilityRole="button"
                  disabled={oldMonthMutation.isPending}
                  onPress={() => oldMonthMutation.mutate()}
                  style={[ui.button, { backgroundColor: t.primarySoft }]}
                >
                  <Text style={[ui.buttonText, { color: t.primary }]}>
                    {oldMonthMutation.isPending ? 'Reading messages...' : `Read ${first.toLocaleDateString('en-IN', { month: 'long' })} bank SMS`}
                  </Text>
                </Pressable>
              </SurfaceCard>
            )}

            {byCategory.length > 0 && (
              <>
                <Text style={[ui.section, { color: t.text }]}>Where it went</Text>
                <SurfaceCard style={{ gap: 14 }}>
                  {byCategory.map((c) => (
                    <View key={c.category} style={{ gap: 6 }}>
                      <View style={ui.row}>
                        <Text style={[ui.body, { color: t.text }]}>{enumLabel(c.category)}</Text>
                        <Text style={[ui.body, ui.figure, { color: t.text }]}>{formatCurrency(c.total, currency)}</Text>
                      </View>
                      <View style={[styles.bar, { backgroundColor: t.surfaceElevated }]}>
                        <View style={[styles.bar, { backgroundColor: t.primary, width: `${(c.total / spent) * 100}%` }]} />
                      </View>
                    </View>
                  ))}
                </SurfaceCard>
              </>
            )}

            <Text style={[ui.section, { color: t.text }]}>All entries</Text>
            <SurfaceCard style={{ paddingVertical: 4 }}>
              {data.expenses.length === 0 && (
                <Text style={[ui.body, { color: t.textMuted, textAlign: 'center', paddingVertical: 20 }]}>
                  Nothing added for this month.
                </Text>
              )}
              {data.expenses.map((e, i) => (
                <Pressable
                  key={e.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Edit ${e.note || enumLabel(e.category)}`}
                  onPress={() => openForm(e)}
                  style={[styles.entry, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.border }]}
                >
                  <Ionicons name={ICONS[e.category]} size={22} color={t.primary} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: t.text, fontSize: 16, fontWeight: '600' }}>{e.note || enumLabel(e.category)}</Text>
                    <Text style={[ui.small, { color: t.textMuted }]}>
                      {dayLabel(e.spentOn)}
                      {e.note ? ` · ${enumLabel(e.category)}` : ''}
                    </Text>
                  </View>
                  <Text style={[ui.figure, { fontSize: 16, color: e.direction === 'RECEIVED' ? t.mint : t.text }]}>
                    {e.direction === 'RECEIVED' ? '+' : ''}
                    {formatCurrency(e.amount, e.currency)}
                  </Text>
                </Pressable>
              ))}
            </SurfaceCard>
            <Text style={[ui.small, { color: t.textMuted, textAlign: 'center' }]}>
              Bills you mark as paid are counted on the Bills tab, not here.
            </Text>
          </>
        )}
      </ScrollView>

      <Sheet visible={formOpen} title={editing ? 'Edit entry' : 'New entry'} onClose={() => setFormOpen(false)}>
        <Segmented
          options={['SPENT', 'RECEIVED'] as const}
          value={direction}
          onChange={(d) => {
            setDirection(d);
            if (d !== direction) setCategory(CATEGORIES[d][0]);
          }}
        />
        <TextInput
          value={amount}
          onChangeText={setAmount}
          accessibilityLabel="Amount"
          keyboardType="decimal-pad"
          placeholder="Amount"
          placeholderTextColor={t.textMuted}
          style={[inputStyle, { fontSize: 22, fontWeight: '700' }]}
        />
        <Text style={[ui.label, { color: t.text }]}>Category</Text>
        <Chips<Category> options={CATEGORIES[direction]} value={category} onChange={setCategory} />
        <Text style={[ui.label, { color: t.text }]}>Date</Text>
        <DateField past value={parseLocalDate(spentOn)} onChange={(d) => d && setSpentOn(localDate(d))} />
        <TextInput
          value={note}
          onChangeText={setNote}
          maxLength={160}
          accessibilityLabel="Note"
          placeholder="Note (optional), such as lunch"
          placeholderTextColor={t.textMuted}
          style={inputStyle}
        />
        {saveMutation.error && <Text style={[ui.label, { color: t.red }]}>{saveMutation.error.message}</Text>}
        <Pressable
          accessibilityRole="button"
          disabled={!canSave}
          onPress={() => saveMutation.mutate()}
          style={[ui.button, { backgroundColor: t.primary, opacity: canSave ? 1 : 0.45 }]}
        >
          <Text style={[ui.buttonText, { color: t.onPrimary }]}>{saveMutation.isPending ? 'Saving...' : 'Save entry'}</Text>
        </Pressable>
        {editing && (
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              Alert.alert('Delete entry?', 'It will be removed from this month.', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Delete', style: 'destructive', onPress: () => deleteMutation.mutate(editing.id) },
              ])
            }
            style={ui.button}
          >
            <Text style={[ui.buttonText, { color: t.red }]}>Delete entry</Text>
          </Pressable>
        )}
      </Sheet>

      <Sheet visible={budgetOpen} title="Monthly budget" onClose={() => setBudgetOpen(false)}>
        <TextInput
          value={budgetText}
          onChangeText={setBudgetText}
          accessibilityLabel="Budget"
          keyboardType="decimal-pad"
          placeholder="Amount for each month"
          placeholderTextColor={t.textMuted}
          style={[inputStyle, { fontSize: 22, fontWeight: '700' }]}
        />
        {budgetMutation.error && <Text style={[ui.label, { color: t.red }]}>{budgetMutation.error.message}</Text>}
        <Pressable
          accessibilityRole="button"
          disabled={!validAmount(budgetText) || budgetMutation.isPending}
          onPress={() => budgetMutation.mutate(Number(budgetText))}
          style={[ui.button, { backgroundColor: t.primary, opacity: validAmount(budgetText) ? 1 : 0.45 }]}
        >
          <Text style={[ui.buttonText, { color: t.onPrimary }]}>Save budget</Text>
        </Pressable>
        {budget !== null && (
          <Pressable accessibilityRole="button" onPress={() => budgetMutation.mutate(null)} style={ui.button}>
            <Text style={[ui.buttonText, { color: t.red }]}>Remove budget</Text>
          </Pressable>
        )}
      </Sheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  track: { height: 8, borderRadius: 4, overflow: 'hidden', marginTop: 6, backgroundColor: 'rgba(255, 255, 255, 0.22)' },
  fill: { height: 8, borderRadius: 4 },
  budgetButton: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  bar: { height: 6, borderRadius: 3, overflow: 'hidden' },
  entry: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12 },
});
