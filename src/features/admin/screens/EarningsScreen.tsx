import { useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { Badge } from '@/components/ui/Badge';
import { Dropdown } from '@/components/ui/Dropdown';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Skeleton } from '@/components/ui/Skeleton';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { DateRange } from '@/features/vendor/components/DateRange';
import { lastDays } from '@/features/vendor/lib/earnings';
import { money } from '@/features/vendor/lib/pod';
import { BUSINESS_MODULES } from '@/features/vendor/lib/business-modules';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePaginated } from '@/hooks/use-paginated';
import { newIdempotencyKey } from '@/lib/api-client';
import { formatDateTime } from '@/lib/dates';
import { Feedback } from '@/lib/haptics';
import { AdminService } from '@/services/admin-service';
import type { EarningsFilter, EarningsSummary, EarningsSums } from '@/types/admin';
import type { BusinessModule } from '@/types/business';
import { useCan } from '../access';
import { Card, Fact, Facts, ListFooter, Note, Row, consoleStyles, errorText } from '../components/parts';
import { earningLines, rateBps, ratePercent } from '../lib/earnings';
import { GROWTH_PERIODS, growthQuery, type GrowthView } from '../lib/growth';
import { MODULE_CHOICES } from '../lib/more-filters';

const signed = (paise: number) => (paise < 0 ? `-${money(-paise)}` : money(paise));

function Lines({ sums }: { sums: EarningsSums }) {
  return (
    <Facts>
      {earningLines(sums).map((l) => (
        <Fact key={l.label} label={l.label} value={signed(l.amount)} warn={l.label === 'Ruxstar earns' && l.amount < 0} />
      ))}
    </Facts>
  );
}

function RateForm({ rate, onSaved }: { rate: EarningsSummary['rate']; onSaved: () => void }) {
  const token = useAuthToken();
  const [text, setText] = useState(rate ? String(rate.bps / 100) : '');
  const [problem, setProblem] = useState<string>();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [key, setKey] = useState(newIdempotencyKey);

  const save = async () => {
    const bps = rateBps(text);
    if (bps === null) return setProblem('Enter a rate from 0 to 10, like 2.36.');
    setProblem(undefined);
    setError(null);
    setBusy(true);
    try {
      await AdminService.setGatewayRate(token, bps, key);
      Feedback.success();
      onSaved();
    } catch (err) {
      Feedback.error();
      setError(errorText(err));
    } finally {
      setKey(newIdempotencyKey());
      setBusy(false);
    }
  };

  return (
    <View style={styles.block}>
      <InputField label="Cashfree fee, % of each payment, GST included" keyboardType="decimal-pad" value={text} error={problem} onChangeText={setText} />
      {error ? <ErrorBanner message={error} /> : null}
      <PrimaryButton label="Save rate" variant="outline" loading={busy} onPress={save} />
    </View>
  );
}

function Summary({ filter }: { filter: EarningsFilter }) {
  const token = useAuthToken();
  const isAdmin = useCan('admin');
  const [saved, setSaved] = useState(false);
  const { data, loading, error, reload } = useAsyncResource(() => AdminService.earningsSummary(token, filter));
  return (
    <AsyncBoundary loading={loading} error={error} hasData={!!data} onRetry={reload} skeletonRows={2}>
      {data ? (
        <Card>
          <View style={styles.block}>
            <Text style={styles.head}>{`${data.orders.toLocaleString('en-IN')} paid ${data.orders === 1 ? 'order' : 'orders'}`}</Text>
            <Lines sums={data} />
            <Note>
              {`${
                data.rate
                  ? `Cashfree's fee is estimated at ${ratePercent(data.rate.bps)} of each payment.`
                  : "Cashfree's fee isn't taken off yet: an admin has to enter the rate first."
              } This is before tax and other costs.`}
            </Note>
            {saved ? <Note>Saved. Payments from now on use this rate.</Note> : null}
            {isAdmin ? (
              <RateForm
                key={data.rate?.from ?? 'none'}
                rate={data.rate}
                onSaved={() => {
                  setSaved(true);
                  reload();
                }}
              />
            ) : null}
          </View>
        </Card>
      ) : null}
    </AsyncBoundary>
  );
}

function Orders({ filter }: { filter: EarningsFilter }) {
  const token = useAuthToken();
  const list = usePaginated((cursor) => AdminService.earnings(token, filter, cursor));
  const [open, setOpen] = useState<string | null>(null);
  const empty = () => {
    if (list.loading) return <Skeleton height={68} radius={14} />;
    if (list.error) return <EmptyState icon="cloud-offline-outline" title="Could not load orders" message={errorText(list.error)} actionLabel="Try again" onAction={list.retry} />;
    return <EmptyState icon="receipt-outline" title="No paid orders in these days" />;
  };
  return (
    <FlatList
      data={list.items}
      keyExtractor={(o) => o.id}
      contentContainerStyle={consoleStyles.list}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={Brand.primarySoft} />}
      onEndReached={list.loadMore}
      onEndReachedThreshold={0.5}
      ListHeaderComponent={<Summary filter={filter} />}
      ListEmptyComponent={empty()}
      ListFooterComponent={<ListFooter list={list} />}
      renderItem={({ item: o }) => {
        const expanded = open === o.id;
        return (
          <Card>
            <Row
              name={o.business.name || o.label}
              title={o.business.name || o.label}
              subtitle={[`#${o.orderNo}`, BUSINESS_MODULES[o.module].label, formatDateTime(o.paidAt), o.final ? null : 'Can change'].filter(Boolean).join(' · ')}
              lines={3}
              right={<Badge label={`Earns ${signed(o.contribution)}`} tone={o.contribution < 0 ? 'error' : 'success'} />}
              onPress={() => setOpen(expanded ? null : o.id)}
            />
            {expanded ? (
              <View style={styles.block}>
                <Lines sums={o} />
                {o.discount > 0 ? <Note>{`Ruxstar paid for a ${money(o.discount)} coupon on this order. It is already taken off.`}</Note> : null}
                {o.final ? null : <Note>Money for this order is still on hold, so a refund can change these numbers.</Note>}
              </View>
            ) : null}
          </Card>
        );
      }}
    />
  );
}

/** What Ruxstar earns on each order. Same as the website. */
export function EarningsScreen() {
  const router = useRouter();
  const [view, setView] = useState<GrowthView>({ period: '30' });
  const change = (next: Partial<GrowthView>) => setView((v) => ({ ...v, ...next }));
  const { query, problem } = growthQuery(view);
  return (
    <SafeAreaView style={styles.container}>
      <View style={consoleStyles.pad}>
        <ScreenHeader title="Earnings" onBack={() => router.back()} />
        <View style={styles.filters}>
          <Dropdown
            title="Period"
            icon="calendar-outline"
            options={GROWTH_PERIODS}
            value={view.period}
            onChange={(period) => change({ period, ...(period === 'custom' && view.period !== 'custom' ? lastDays(Number(view.period)) : {}) })}
          />
          <Dropdown
            title="Module"
            options={[{ key: '', label: 'Every module' }, ...MODULE_CHOICES]}
            value={view.module ?? ''}
            onChange={(m) => change({ module: (m || undefined) as BusinessModule | undefined })}
          />
          {view.period === 'custom' ? <DateRange days={{ from: view.from, to: view.to }} onChange={(days) => change({ from: days.from, to: days.to })} /> : null}
        </View>
        {problem ? <Text style={styles.muted}>{problem}</Text> : null}
      </View>
      {query ? <Orders key={JSON.stringify(query)} filter={query} /> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Brand.bg },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two, paddingBottom: Spacing.two },
  block: { gap: Spacing.two },
  head: { ...Typography.title, color: Brand.text },
  muted: { ...Typography.caption, color: Brand.textMuted },
});
