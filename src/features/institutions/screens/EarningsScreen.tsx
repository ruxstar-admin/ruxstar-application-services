import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { Badge } from '@/components/ui/Badge';
import { ListRow } from '@/components/ui/ListRow';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { Card, Notice, Section } from '@/features/coaching/components/Parts';
import { money } from '@/features/vendor/lib/pod';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePaginated } from '@/hooks/use-paginated';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { InstitutionService } from '@/services/institution-service';
import { amountText, dayText, monthLabel, repAccess } from '../lib/institution';

function Stat({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${label} ${value}. ${note}`}>
      <Text style={styles.small}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.faint}>{note}</Text>
    </View>
  );
}

/** The institution's share of Ruxstar's commission on its students' purchases, where it's paid, and each month's statement. */
export function EarningsScreen() {
  const router = useRouter();
  const token = useAuthToken();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading, error, reload } = useAsyncResource(async () => {
    const [institution, earnings, months] = await Promise.all([
      InstitutionService.get(token, id),
      InstitutionService.earnings(token, id),
      InstitutionService.statements(token, id),
    ]);
    return { institution, earnings, months: months.items };
  }, id);
  const payouts = usePaginated((cursor) => InstitutionService.payouts(token, id, cursor));
  const refresh = () => {
    reload();
    payouts.refresh();
  };
  useRefetchOnFocus(refresh);

  const canSetBank = data ? repAccess(data.institution).act : false;
  const openBank = () => router.push({ pathname: '/(customer)/community/college/[id]/bank', params: { id } });

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <ScreenHeader title="Earnings" onBack={() => router.back()} />
      </View>
      <AsyncBoundary loading={loading && !data} error={error} hasData={!!data} onRetry={reload} skeletonRows={5}>
        {data ? (
          <ScrollView
            contentContainerStyle={styles.content}
            refreshControl={<RefreshControl refreshing={false} onRefresh={refresh} tintColor={Brand.primarySoft} />}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.hero}>
              <Text style={styles.small}>Ready to be paid</Text>
              <Text style={styles.heroValue}>{money(data.earnings.balance.available)}</Text>
              <Text style={styles.faint}>From closed months and events that have ended. Ruxstar sends it to the bank account below.</Text>
            </View>
            <View style={styles.stats}>
              <Stat label="Not ready yet" value={amountText(data.earnings.balance.pending)} note="This month’s shares, and tickets for events not over" />
              <Stat label="Paid so far" value={money(data.earnings.balance.paidOut)} note="To the bank account" />
            </View>
            <Notice
              text={`The institution earns ${data.earnings.sharePercent}% of Ruxstar’s commission on what its linked students buy on Ruxstar, for ${data.earnings.windowDays} days after each one first links. The platform fee doesn’t count. A refund takes its share back. Paid tickets for its community’s and clubs’ events come here too, less Ruxstar’s commission.`}
            />

            <Section title="Bank account" />
            {data.earnings.bank ? (
              <Card>
                <Text style={styles.strong}>{data.earnings.bank.holderName}</Text>
                <Text style={styles.small}>{`Account ending ${data.earnings.bank.last4} · ${data.earnings.bank.ifsc}`}</Text>
                {canSetBank ? <TextLink label="Change bank account" onPress={openBank} /> : null}
              </Card>
            ) : canSetBank ? (
              <ListRow icon="card-outline" title="Add a bank account" subtitle="Ruxstar pays the institution’s share here" onPress={openBank} />
            ) : (
              <Text style={styles.small}>No bank account yet. A verified representative can add one once Ruxstar verifies the institution.</Text>
            )}

            <Section title="Payouts" />
            {payouts.items.length ? (
              <>
                {payouts.items.map((p) => (
                  <ListRow key={p.id} icon="cash-outline" title={money(p.amount)} subtitle={`Paid ${dayText(p.paidAt)} · UTR ${p.utr}`} />
                ))}
                {payouts.hasMore ? <TextLink label={payouts.loadingMore ? 'Loading…' : 'Show older payouts'} onPress={payouts.loadMore} /> : null}
              </>
            ) : payouts.loading ? null : payouts.error ? (
              <TextLink label="Couldn’t load payouts. Try again" onPress={payouts.retry} />
            ) : (
              <Text style={styles.small}>No payouts yet. Ruxstar pays what’s ready to the bank account above.</Text>
            )}

            <Section title="Monthly statements" />
            {data.months.length ? (
              data.months.map((m) => (
                <ListRow
                  key={m.month}
                  title={monthLabel(m.month)}
                  subtitle={`${amountText(m.totals.net)} · ${m.totals.count} ${m.totals.count === 1 ? 'entry' : 'entries'}${m.totals.tickets ? ` · ${money(m.totals.tickets)} from tickets` : ''}${m.totals.clawbacks ? ` · ${money(m.totals.clawbacks)} taken back` : ''}`}
                  right={<Badge label={m.status === 'closed' ? 'Closed' : 'Open'} tone={m.status === 'closed' ? 'success' : 'neutral'} />}
                  onPress={() => router.push({ pathname: '/(customer)/community/college/[id]/statements/[month]', params: { id, month: m.month } })}
                />
              ))
            ) : (
              <Text style={styles.small}>Nothing yet. Each month with a share shows up here.</Text>
            )}
          </ScrollView>
        ) : null}
      </AsyncBoundary>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Brand.bg },
  header: { paddingHorizontal: Spacing.three },
  content: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.five, gap: Spacing.three },
  hero: { gap: 4, padding: Spacing.four, borderRadius: Radius.lg, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border },
  heroValue: { ...Typography.title, color: Brand.text },
  stats: { flexDirection: 'row', gap: Spacing.three },
  stat: { flex: 1, gap: 2, padding: Spacing.three, borderRadius: Radius.lg, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border },
  statValue: { ...Typography.bodyStrong, color: Brand.text },
  strong: { ...Typography.bodyStrong, fontSize: 15, color: Brand.text },
  small: { ...Typography.caption, color: Brand.textMuted },
  faint: { ...Typography.caption, color: Brand.textFaint },
});
