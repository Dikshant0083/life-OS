import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BillCategory, BillResponse } from '@/types/api';
import { dayLabel, enumLabel, formatCurrency, localDate } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { ui } from '@/theme/styles';
import { Pill } from '@/components/Pill';
import { SurfaceCard } from '@/components/SurfaceCard';

export const BILL_ICONS: Record<BillCategory, React.ComponentProps<typeof Ionicons>['name']> = {
  ELECTRICITY: 'flash-outline',
  WATER: 'water-outline',
  INTERNET: 'wifi-outline',
  MOBILE: 'phone-portrait-outline',
  RENT: 'home-outline',
  CREDIT_CARD: 'card-outline',
  INSURANCE: 'shield-checkmark-outline',
  LOAN_EMI: 'cash-outline',
  OTT: 'tv-outline',
  SUBSCRIPTION: 'repeat-outline',
  GYM: 'barbell-outline',
  EDUCATION: 'school-outline',
  CUSTOM: 'receipt-outline',
};

interface Props {
  bill: BillResponse;
  onPress?: () => void;
  onPay?: () => void;
}

/** Paid today, or paid this month with nothing more due until a later one. Stops a second tap from paying the next month too. */
export function isSettled(bill: BillResponse): boolean {
  if (!bill.lastPaidAt) return false;
  const paid = localDate(new Date(bill.lastPaidAt));
  const today = localDate();
  return paid === today || (paid.slice(0, 7) === today.slice(0, 7) && bill.dueDate.slice(0, 7) > today.slice(0, 7));
}

export function BillRow({ bill, onPress, onPay }: Props) {
  const t = useTheme();
  const settled = isSettled(bill);
  const overdue = bill.effectiveStatus === 'OVERDUE';
  const payable = onPay !== undefined && !settled && bill.effectiveStatus !== 'PAID';
  const amount = <Text style={[ui.figure, { color: t.text, fontSize: payable ? 15 : 17 }]}>{formatCurrency(bill.amount, bill.currency)}</Text>;
  return (
    <SurfaceCard style={{ padding: 0 }}>
      <View style={styles.row}>
        <Pressable accessibilityRole={onPress ? 'button' : undefined} disabled={!onPress} onPress={onPress} style={styles.main}>
          <View style={[styles.icon, { backgroundColor: overdue ? t.redSoft : t.amberSoft }]}>
            <Ionicons name={BILL_ICONS[bill.category] ?? 'receipt-outline'} size={20} color={overdue ? t.red : t.amber} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.name, { color: t.text }]}>{bill.name}</Text>
            {payable && amount /* beside the button there is no room for both the name and the amount */}
            <Text style={[ui.small, { color: overdue ? t.red : t.textMuted }]}>
              {settled ? 'Next ' : ''}{dayLabel(bill.dueDate)} · {enumLabel(bill.recurrenceFrequency)}
            </Text>
          </View>
          {!payable && amount}
        </Pressable>
        {onPay && settled && <View><Pill label="Paid" bg={t.mintSoft} color={t.mint} /></View>}
        {payable && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Mark ${bill.name} as paid`}
            onPress={onPay}
            style={[styles.pay, { backgroundColor: t.primarySoft }]}
          >
            <Text style={{ color: t.primary, fontSize: 14, fontWeight: '700' }}>Mark paid</Text>
          </Pressable>
        )}
      </View>
    </SurfaceCard>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingRight: 14 },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, paddingRight: 12 },
  icon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 16, fontWeight: '600' },
  pay: { paddingHorizontal: 14, height: 44, borderRadius: 22, justifyContent: 'center' },
});
