import React, { useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { api, APP_DOWNLOAD_URL } from '@/services/api';
import { useTheme } from '@/theme/useTheme';
import { ui } from '@/theme/styles';
import {
  addDays,
  balanceLabel,
  countdownLabel,
  dayLabel,
  formatCurrency,
  localDate,
  parseLocalDate,
  validAmount,
} from '@/theme/tokens';
import { Group, GroupMember, TripItem } from '@/types/api';
import { Chips, Segmented } from '@/components/Choices';
import { DateField } from '@/components/DateField';
import { GroupForm } from '@/components/GroupForm';
import { LoadState } from '@/components/LoadState';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Sheet } from '@/components/Sheet';
import { SurfaceCard } from '@/components/SurfaceCard';

type Tab = 'LIST' | 'PLAN' | 'PACKING' | 'MONEY' | 'FRIENDS';
const ANY_DAY = 'ANY';

/** Every day of the trip, up to two months. */
function tripDays(g: Group): string[] {
  const days: string[] = [];
  for (let d = g.startDate!; d <= (g.endDate ?? g.startDate!) && days.length < 62; d = addDays(d, 1)) days.push(d);
  return days;
}

export default function GroupScreen() {
  const t = useTheme();
  const qc = useQueryClient();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: group, error, refetch } = useQuery({ queryKey: ['group', id], queryFn: () => api.getGroup(id), refetchInterval: 15_000 }); // others may be changing it too

  const [picked, setPicked] = useState<Tab | null>(null);
  const [sheet, setSheet] = useState<'edit' | 'expense' | 'member' | null>(null);

  const [itemTitle, setItemTitle] = useState('');
  const [itemDay, setItemDay] = useState(ANY_DAY);

  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [paidBy, setPaidBy] = useState('');
  const [splitWith, setSplitWith] = useState<string[]>([]);
  const [spentOn, setSpentOn] = useState(localDate());

  const [member, setMember] = useState<GroupMember | null>(null);
  const [memberName, setMemberName] = useState('');
  const [upiId, setUpiId] = useState('');

  // Every change returns the whole group with fresh balances
  const change = useMutation({
    mutationFn: (run: () => Promise<Group>) => run(),
    onSuccess: (saved) => {
      qc.setQueryData(['group', id], saved);
      qc.invalidateQueries({ queryKey: ['groups'] });
      setSheet(null);
    },
    onError: (e) => {
      if (!sheet) Alert.alert('Could not save', e.message); // an open sheet shows the error itself
    },
  });

  // The owner deletes the group; anyone else only takes themselves out
  const leaveMutation = useMutation({
    mutationFn: async () => {
      if (group!.owner) await api.deleteGroup(id);
      else await api.removeMember(id, group!.members.find((m) => m.me)!.id);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['groups'] });
      router.back();
    },
    onError: (e) => Alert.alert('That did not work', e.message),
  });

  if (!group) {
    return (
      <SafeAreaView style={[ui.safe, { backgroundColor: t.bg }]}>
        <View style={ui.scroll}>
          <ScreenHeader title="" />
          <LoadState error={error} onRetry={refetch} />
        </View>
      </SafeAreaView>
    );
  }

  const trip = Boolean(group.startDate);
  const tabs: Tab[] = trip ? ['PLAN', 'PACKING', 'MONEY', 'FRIENDS'] : ['MONEY', 'LIST', 'FRIENDS'];
  const tab = picked ?? tabs[0];
  const me = group.members.find((m) => m.me)!;
  const byId = new Map(group.members.map((m) => [m.id, m]));
  const nameOf = (memberId: string) => byId.get(memberId)?.name ?? '';
  const money = (n: number) => formatCurrency(n, group.currency);
  const inputStyle = [ui.input, { color: t.text, backgroundColor: t.surfaceElevated, borderColor: t.border }];

  const openExpense = () => {
    change.reset();
    setTitle('');
    setAmount('');
    setPaidBy(me.id);
    setSplitWith(group.members.map((m) => m.id));
    setSpentOn(localDate());
    setSheet('expense');
  };
  const openMember = (m: GroupMember | null) => {
    if (m?.joined && !m.me) {
      const remove = { text: 'Remove', style: 'destructive' as const, onPress: () => change.mutate(() => api.removeMember(id, m.id)) };
      Alert.alert(m.name, `${m.upiId ? `UPI: ${m.upiId}` : 'No UPI ID yet'}. Only ${m.name} can change their details.`, [
        { text: 'Close', style: 'cancel' },
        ...(group.owner ? [remove] : []),
      ]);
      return;
    }
    change.reset();
    setMember(m);
    setMemberName(m?.name ?? '');
    setUpiId(m?.upiId ?? '');
    setSheet('member');
  };

  const recordPayment = (from: string, to: string, value: number) =>
    change.mutate(() =>
      api.addGroupExpense(id, { title: 'Payment', amount: value, paidBy: from, splitWith: [to], spentOn: localDate(), settlement: true })
    );

  const payByUpi = async (to: GroupMember, value: number) => {
    if (!to.upiId) {
      openMember(to);
      return;
    }
    const url = `upi://pay?pa=${to.upiId}&pn=${encodeURIComponent(to.name)}&am=${value.toFixed(2)}&cu=INR&tn=${encodeURIComponent(group.name)}`;
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert('No UPI app found', `Install a UPI app such as GPay or PhonePe, or pay ${to.upiId} yourself and tap Mark paid.`);
      return;
    }
    // The UPI app does not tell us the result
    Alert.alert('Did the payment go through?', `${money(value)} to ${to.name}`, [
      { text: 'No', style: 'cancel' },
      { text: 'Yes, mark paid', onPress: () => recordPayment(me.id, to.id, value) },
    ]);
  };

  const invite = async (m: GroupMember) => {
    try {
      const { code } = await api.inviteMember(id, m.id);
      await Share.share({
        message: `Hi ${m.name}, join "${group.name}" on LifeOS. Open ${trip ? 'Trips' : 'Split'}, tap "Join with a code" and enter ${code}\n\nGet the app (Android): ${APP_DOWNLOAD_URL}`,
      });
    } catch (e) {
      Alert.alert('Could not invite', (e as Error).message);
    }
  };

  const remind = (from: GroupMember, value: number) =>
    Share.share({
      message: `Hi ${from.name}, your share for ${group.name} is ${money(value)}.${me.upiId ? ` You can pay me on UPI: ${me.upiId}` : ''}`,
    }).catch(() => {}); // closing the share sheet is not a problem

  const itemRow = (item: TripItem, i: number) => (
    <View key={item.id} style={[styles.item, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.border }]}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel={item.title}
        accessibilityState={{ checked: item.done }}
        onPress={() => change.mutate(() => api.setTripItemDone(id, item.id, !item.done))}
        style={styles.itemMain}
      >
        <Ionicons name={item.done ? 'checkbox' : 'square-outline'} size={24} color={item.done ? t.primary : t.textMuted} />
        <Text
          style={{ flex: 1, fontSize: 16, color: item.done ? t.textMuted : t.text, textDecorationLine: item.done ? 'line-through' : 'none' }}
        >
          {item.title}
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Delete ${item.title}`}
        onPress={() => change.mutate(() => api.deleteTripItem(id, item.id))}
        style={styles.iconButton}
      >
        <Ionicons name="close" size={20} color={t.textMuted} />
      </Pressable>
    </View>
  );

  const kind = tab === 'PACKING' ? 'PACK' : 'PLAN';
  const items = group.items.filter((x) => x.kind === kind);
  const addItem = () => {
    const value = itemTitle.trim();
    if (!value) return;
    const plannedOn = kind === 'PLAN' && itemDay !== ANY_DAY ? itemDay : undefined;
    change.mutate(() => api.addTripItem(id, { kind, title: value, plannedOn }), { onSuccess: () => setItemTitle('') });
  };
  const days = trip ? tripDays(group) : [];
  const plannedDays = [...new Set(items.map((x) => x.plannedOn ?? ANY_DAY))].sort((a, b) => (a === ANY_DAY ? 1 : b === ANY_DAY ? -1 : a.localeCompare(b)));
  const dayName = (d: string) => (d === ANY_DAY ? 'Any day' : days.includes(d) ? `Day ${days.indexOf(d) + 1}, ${dayLabel(d)}` : dayLabel(d));

  const canAddExpense = Boolean(title.trim()) && validAmount(amount) && splitWith.length > 0 && !change.isPending;

  return (
    <SafeAreaView style={[ui.safe, { backgroundColor: t.bg }]}>
      <KeyboardAwareScrollView bottomOffset={90} contentContainerStyle={[ui.scroll, { paddingBottom: 40 }]} keyboardShouldPersistTaps="handled">
        <ScreenHeader title={group.name}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Edit details"
            onPress={() => setSheet('edit')}
            style={styles.iconButton}
          >
            <Ionicons name="create-outline" size={24} color={t.text} />
          </Pressable>
        </ScreenHeader>

        <View style={[ui.hero, { backgroundColor: t.hero }]}>
          {trip && (
            <>
              <Text style={[ui.label, { color: t.onHeroMuted }]}>
                {dayLabel(group.startDate!)}
                {group.endDate && group.endDate !== group.startDate ? ` to ${dayLabel(group.endDate)}` : ''}
              </Text>
              <Text style={[ui.figure, { color: t.onHero, fontSize: 36 }]}>{countdownLabel(group)}</Text>
            </>
          )}
          <Text style={[ui.body, { color: t.onHero, fontWeight: '600' }]}>{balanceLabel(group)}</Text>
          {group.total > 0 && <Text style={[ui.body, { color: t.onHeroMuted }]}>{money(group.total)} spent together</Text>}
        </View>

        <Segmented options={tabs} value={tab} onChange={setPicked} />

        {(tab === 'PLAN' || tab === 'PACKING' || tab === 'LIST') && (
          <>
            <View style={ui.row}>
              <TextInput
                value={itemTitle}
                onChangeText={setItemTitle}
                onSubmitEditing={addItem}
                maxLength={160}
                accessibilityLabel={tab === 'PLAN' ? 'Plan' : tab === 'LIST' ? 'List item' : 'Packing item'}
                placeholder={tab === 'PLAN' ? 'A place or an activity' : tab === 'LIST' ? 'Something to buy or do' : 'Something to pack'}
                placeholderTextColor={t.textMuted}
                style={[ui.input, { flex: 1, color: t.text, backgroundColor: t.surface, borderColor: t.border }]}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={tab === 'PLAN' ? 'Add plan' : tab === 'LIST' ? 'Add list item' : 'Add packing item'}
                disabled={!itemTitle.trim() || change.isPending}
                onPress={addItem}
                style={[ui.button, { backgroundColor: t.primary, opacity: itemTitle.trim() ? 1 : 0.45 }]}
              >
                <Text style={[ui.buttonText, { color: t.onPrimary }]}>Add</Text>
              </Pressable>
            </View>
            {tab === 'PLAN' && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                <Chips options={[ANY_DAY, ...days]} value={itemDay} onChange={setItemDay} label={dayName} />
              </ScrollView>
            )}
            {items.length === 0 && (
              <SurfaceCard>
                <Text style={[ui.body, { color: t.textMuted, textAlign: 'center', paddingVertical: 20 }]}>
                  {tab === 'PLAN' ? 'Nothing planned yet.' : tab === 'LIST' ? 'This list is empty. Everyone who joins can add to it.' : 'Your packing list is empty.'}
                </Text>
              </SurfaceCard>
            )}
            {tab !== 'PLAN' && items.length > 0 && <SurfaceCard style={styles.list}>{items.map(itemRow)}</SurfaceCard>}
            {tab === 'PLAN' &&
              plannedDays.map((d) => (
                <View key={d} style={{ gap: 8 }}>
                  <Text style={[ui.section, { color: t.text }]}>{dayName(d)}</Text>
                  <SurfaceCard style={styles.list}>{items.filter((x) => (x.plannedOn ?? ANY_DAY) === d).map(itemRow)}</SurfaceCard>
                </View>
              ))}
          </>
        )}

        {tab === 'MONEY' && (
          <>
            <Pressable accessibilityRole="button" onPress={openExpense} style={[ui.button, { backgroundColor: t.primary }]}>
              <Text style={[ui.buttonText, { color: t.onPrimary }]}>Add expense</Text>
            </Pressable>

            {group.debts.length > 0 && <Text style={[ui.section, { color: t.text }]}>To settle up</Text>}
            {group.debts.map((d) => {
              const from = byId.get(d.from)!;
              const to = byId.get(d.to)!;
              return (
                <SurfaceCard key={d.from + d.to} style={{ gap: 12 }}>
                  <View style={ui.row}>
                    <Text style={{ flex: 1, color: t.text, fontSize: 16, fontWeight: '600' }}>
                      {from.me ? `You pay ${to.name}` : `${from.name} pays ${to.me ? 'you' : to.name}`}
                    </Text>
                    <Text style={[ui.figure, { color: from.me ? t.red : to.me ? t.mint : t.text, fontSize: 18 }]}>{money(d.amount)}</Text>
                  </View>
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    {from.me && group.currency === 'INR' && (
                      <Pressable accessibilityRole="button" onPress={() => payByUpi(to, d.amount)} style={[styles.action, { backgroundColor: t.primary }]}>
                        <Text style={[ui.label, { color: t.onPrimary }]}>{to.upiId ? 'Pay by UPI' : 'Add UPI ID'}</Text>
                      </Pressable>
                    )}
                    {to.me && (
                      <Pressable accessibilityRole="button" onPress={() => remind(from, d.amount)} style={[styles.action, { backgroundColor: t.primary }]}>
                        <Text style={[ui.label, { color: t.onPrimary }]}>Send reminder</Text>
                      </Pressable>
                    )}
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Mark paid: ${from.name} to ${to.name}`}
                      disabled={change.isPending}
                      onPress={() => recordPayment(d.from, d.to, d.amount)}
                      style={[styles.action, { backgroundColor: t.primarySoft }]}
                    >
                      <Text style={[ui.label, { color: t.primary }]}>Mark paid</Text>
                    </Pressable>
                  </View>
                </SurfaceCard>
              );
            })}

            <Text style={[ui.section, { color: t.text }]}>All expenses</Text>
            <SurfaceCard style={styles.list}>
              {group.expenses.length === 0 && (
                <Text style={[ui.body, { color: t.textMuted, textAlign: 'center', paddingVertical: 20 }]}>No expenses yet.</Text>
              )}
              {group.expenses.map((e, i) => (
                <View key={e.id} style={[styles.item, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.border }]}>
                  <View style={{ flex: 1, paddingVertical: 10 }}>
                    <Text style={{ color: t.text, fontSize: 16, fontWeight: '600' }}>
                      {e.settlement ? `${nameOf(e.paidBy)} paid ${nameOf(e.splitWith[0])}` : e.title}
                    </Text>
                    <Text style={[ui.small, { color: t.textMuted }]}>
                      {dayLabel(e.spentOn)}
                      {e.settlement ? '' : ` · ${nameOf(e.paidBy)} paid for ${e.splitWith.length === group.members.length ? 'everyone' : e.splitWith.map(nameOf).join(', ')}`}
                    </Text>
                  </View>
                  <Text style={[ui.figure, { color: t.text, fontSize: 16 }]}>{money(e.amount)}</Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Delete ${e.title}`}
                    onPress={() =>
                      Alert.alert('Delete this entry?', 'Everyone’s balance will be worked out again.', [
                        { text: 'Cancel', style: 'cancel' },
                        { text: 'Delete', style: 'destructive', onPress: () => change.mutate(() => api.deleteGroupExpense(id, e.id)) },
                      ])
                    }
                    style={styles.iconButton}
                  >
                    <Ionicons name="close" size={20} color={t.textMuted} />
                  </Pressable>
                </View>
              ))}
            </SurfaceCard>
          </>
        )}

        {tab === 'FRIENDS' && (
          <>
            <SurfaceCard style={styles.list}>
              {group.members.map((m, i) => (
                <Pressable
                  key={m.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Edit ${m.name}`}
                  onPress={() => openMember(m)}
                  style={[styles.item, { minHeight: 60 }, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.border }]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: t.text, fontSize: 16, fontWeight: '600' }}>{m.name}</Text>
                    <Text style={[ui.small, { color: t.textMuted }]}>
                      {m.upiId || 'No UPI ID yet'}
                      {m.joined && !m.me ? ' · Joined' : ''}
                    </Text>
                  </View>
                  {group.owner && !m.joined && (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Invite ${m.name}`}
                      onPress={() => invite(m)}
                      style={[styles.invite, { backgroundColor: t.primarySoft }]}
                    >
                      <Text style={[ui.label, { color: t.primary }]}>Invite</Text>
                    </Pressable>
                  )}
                  <Ionicons name="create-outline" size={20} color={t.textMuted} />
                </Pressable>
              ))}
            </SurfaceCard>
            <Pressable accessibilityRole="button" onPress={() => openMember(null)} style={[ui.button, { backgroundColor: t.primary }]}>
              <Text style={[ui.buttonText, { color: t.onPrimary }]}>Add friend</Text>
            </Pressable>
            <Text style={[ui.small, { color: t.textMuted, textAlign: 'center' }]}>
              {group.owner
                ? 'Tap Invite to send a friend a code. Once they join, you both see and change the same group.'
                : 'Everyone who joined sees and changes the same group.'}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                group.owner
                  ? Alert.alert(trip ? 'Delete trip?' : 'Delete group?', 'Its plans, expenses and friends will be removed for everyone.', [
                      { text: 'Cancel', style: 'cancel' },
                      { text: 'Delete', style: 'destructive', onPress: () => leaveMutation.mutate() },
                    ])
                  : Alert.alert(trip ? 'Leave trip?' : 'Leave group?', 'You will no longer see it. Your name stays on its expenses.', [
                      { text: 'Cancel', style: 'cancel' },
                      { text: 'Leave', style: 'destructive', onPress: () => leaveMutation.mutate() },
                    ])
              }
              style={ui.button}
            >
              <Text style={[ui.buttonText, { color: t.red }]}>{group.owner ? 'Delete' : 'Leave'} {trip ? 'trip' : 'group'}</Text>
            </Pressable>
          </>
        )}
      </KeyboardAwareScrollView>

      <GroupForm visible={sheet === 'edit'} trip={trip} group={group} onClose={() => setSheet(null)} onSaved={() => setSheet(null)} />

      <Sheet visible={sheet === 'expense'} title="Add expense" onClose={() => setSheet(null)}>
        <TextInput
          value={title}
          onChangeText={setTitle}
          maxLength={160}
          accessibilityLabel="What for"
          placeholder="What for? Such as hotel"
          placeholderTextColor={t.textMuted}
          style={inputStyle}
        />
        <TextInput
          value={amount}
          onChangeText={setAmount}
          keyboardType="decimal-pad"
          accessibilityLabel="Amount"
          placeholder="Amount"
          placeholderTextColor={t.textMuted}
          style={[inputStyle, { fontSize: 22, fontWeight: '700' }]}
        />
        <Text style={[ui.label, { color: t.text }]}>Paid by</Text>
        <Chips options={group.members.map((m) => m.id)} value={paidBy} onChange={setPaidBy} label={nameOf} />
        <Text style={[ui.label, { color: t.text }]}>Split equally between</Text>
        <View style={styles.people}>
          {group.members.map((m) => {
            const on = splitWith.includes(m.id);
            return (
              <Pressable
                key={m.id}
                accessibilityRole="checkbox"
                accessibilityLabel={`Split with ${m.name}`}
                accessibilityState={{ checked: on }}
                onPress={() => setSplitWith(on ? splitWith.filter((x) => x !== m.id) : [...splitWith, m.id])}
                style={[styles.person, { backgroundColor: on ? t.primarySoft : t.surfaceElevated }]}
              >
                <Ionicons name={on ? 'checkbox' : 'square-outline'} size={18} color={on ? t.primary : t.textMuted} />
                <Text style={[ui.label, { color: on ? t.primary : t.text }]}>{m.name}</Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={[ui.label, { color: t.text }]}>Date</Text>
        <DateField past value={parseLocalDate(spentOn)} onChange={(d) => d && setSpentOn(localDate(d))} />
        {change.error && <Text style={[ui.label, { color: t.red }]}>{change.error.message}</Text>}
        <Pressable
          accessibilityRole="button"
          disabled={!canAddExpense}
          onPress={() =>
            change.mutate(() =>
              api.addGroupExpense(id, { title: title.trim(), amount: Number(amount), paidBy, splitWith, spentOn, settlement: false })
            )
          }
          style={[ui.button, { backgroundColor: t.primary, opacity: canAddExpense ? 1 : 0.45 }]}
        >
          <Text style={[ui.buttonText, { color: t.onPrimary }]}>Save expense</Text>
        </Pressable>
      </Sheet>

      <Sheet visible={sheet === 'member'} title={member ? member.name : 'Add friend'} onClose={() => setSheet(null)}>
        <TextInput
          value={memberName}
          onChangeText={setMemberName}
          maxLength={60}
          editable={!member?.me}
          accessibilityLabel="Name"
          placeholder="Name"
          placeholderTextColor={t.textMuted}
          style={[inputStyle, member?.me && { opacity: 0.6 }]}
        />
        <TextInput
          value={upiId}
          onChangeText={setUpiId}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          accessibilityLabel="UPI ID"
          placeholder="UPI ID (optional), such as name@okaxis"
          placeholderTextColor={t.textMuted}
          style={inputStyle}
        />
        {change.error && <Text style={[ui.label, { color: t.red }]}>{change.error.message}</Text>}
        <Pressable
          accessibilityRole="button"
          disabled={!memberName.trim() || change.isPending}
          onPress={() => change.mutate(() => api.saveMember(id, { name: memberName.trim(), upiId: upiId.trim() || undefined }, member?.id))}
          style={[ui.button, { backgroundColor: t.primary, opacity: memberName.trim() ? 1 : 0.45 }]}
        >
          <Text style={[ui.buttonText, { color: t.onPrimary }]}>Save</Text>
        </Pressable>
        {member && !member.me && (
          <Pressable accessibilityRole="button" onPress={() => change.mutate(() => api.removeMember(id, member.id))} style={ui.button}>
            <Text style={[ui.buttonText, { color: t.red }]}>Remove friend</Text>
          </Pressable>
        )}
      </Sheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  list: { paddingVertical: 4 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  itemMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52 },
  invite: { minHeight: 44, borderRadius: 14, paddingHorizontal: 16, justifyContent: 'center' },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  action: { flex: 1, minHeight: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  people: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  person: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, minHeight: 44, borderRadius: 22 },
});
