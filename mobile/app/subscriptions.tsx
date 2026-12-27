import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/services/api';
import { useTheme } from '@/theme/useTheme';
import { ui } from '@/theme/styles';
import { daysUntil, formatCurrency } from '@/theme/tokens';
import { BillCategory, BillRecurrence } from '@/types/api';
import { BillRow } from '@/components/BillRow';
import { LoadState } from '@/components/LoadState';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SurfaceCard } from '@/components/SurfaceCard';

const KINDS: BillCategory[] = ['OTT', 'SUBSCRIPTION', 'GYM'];
const PER_YEAR: Record<BillRecurrence, number> = { ONE_TIME: 0, WEEKLY: 52, MONTHLY: 12, QUARTERLY: 4, YEARLY: 1 };

/** The repeating OTT, subscription and gym bills, with what they cost together. */
export default function SubscriptionsScreen() {
  const t = useTheme();
  const { data, error, refetch } = useQuery({ queryKey: ['bills'], queryFn: api.getBills });
  const subs = (data?.bills ?? []).filter((b) => KINDS.includes(b.category) && PER_YEAR[b.recurrenceFrequency] > 0);
  const yearly = subs.reduce((acc, b) => acc + b.amount * PER_YEAR[b.recurrenceFrequency], 0);
  const soon = subs.filter((b) => daysUntil(b.dueDate) <= 7).length;

  return (
    <SafeAreaView style={[ui.safe, { backgroundColor: t.bg }]}>
      <ScrollView contentContainerStyle={[ui.scroll, { paddingBottom: 40 }]}>
        <ScreenHeader title="Subscriptions" />
        {!data && <LoadState error={error} onRetry={refetch} />}
        {data && (
          <>
            <View style={[ui.hero, { backgroundColor: t.hero }]}>
              <Text style={[ui.label, { color: t.onHeroMuted }]}>Cost per month</Text>
              <Text style={[ui.figure, { color: t.onHero, fontSize: 40 }]}>
                {formatCurrency(Math.round(yearly / 12), data.currency)}
              </Text>
              <Text style={[ui.body, { color: t.onHero }]}>{formatCurrency(Math.round(yearly), data.currency)} per year</Text>
              {soon > 0 && (
                <Text style={[ui.body, { color: t.onHero }]}>
                  {soon} {soon === 1 ? 'renews' : 'renew'} in the next 7 days
                </Text>
              )}
            </View>
            {subs.length === 0 && (
              <SurfaceCard>
                <Text style={[ui.body, { color: t.textMuted, textAlign: 'center', paddingVertical: 20 }]}>
                  Add a repeating bill with the type OTT, Subscription or Gym and it will show up here.
                </Text>
              </SurfaceCard>
            )}
            {subs.map((b) => (
              <BillRow key={b.id} bill={b} />
            ))}
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                router.dismissTo({ pathname: '/(tabs)/bills', params: { add: String(Date.now()), category: 'SUBSCRIPTION' } })
              }
              style={[ui.button, { backgroundColor: t.primary }]}
            >
              <Text style={[ui.buttonText, { color: t.onPrimary }]}>Add subscription</Text>
            </Pressable>
            <Text style={[ui.small, { color: t.textMuted, textAlign: 'center' }]}>
              To change or delete one, open it on the Bills tab.
            </Text>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
