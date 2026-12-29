import { useRef, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SegmentedTabs } from '@/components/ui/SegmentedTabs';
import { Skeleton } from '@/components/ui/Skeleton';
import { Brand, Spacing } from '@/constants/theme';
import { money } from '@/features/vendor/lib/pod';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePaginated } from '@/hooks/use-paginated';
import { IdempotentAttempt } from '@/lib/api-client';
import { formatDateTime } from '@/lib/dates';
import { Feedback } from '@/lib/haptics';
import { timeAgo } from '@/lib/time';
import { AdminService } from '@/services/admin-service';
import type { StaffRefund } from '@/types/admin';
import { useCan } from '../access';
import { Card, Fact, Facts, Note, Row, consoleStyles, errorText } from '../components/parts';

type Tab = 'failed' | 'pending' | 'unmatched';

const TABS = [
  { key: 'failed', label: 'Failed' },
  { key: 'pending', label: 'On the way' },
  { key: 'unmatched', label: 'Unmatched payments' },
] as const satisfies readonly { key: Tab; label: string }[];

function Loading() {
  return (
    <View style={consoleStyles.skeletons}>
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} height={68} radius={14} />
      ))}
    </View>
  );
}

function RefundDetail({ refund, onSent }: { refund: StaffRefund; onSent: (after: StaffRefund) => void }) {
  const token = useAuthToken();
  const canManage = useCan('orders.manage');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const key = useRef(new IdempotentAttempt());

  const send = async () => {
    setSending(true);
    setError(null);
    try {
      const after = await AdminService.retryRefund(token, refund, key.current.keyFor(refund.id));
      key.current.settle();
      if (after.status === 'failed') Feedback.error();
      else Feedback.success();
      onSent(after);
    } catch (err) {
      Feedback.error();
      key.current.settle(err);
      setError(errorText(err));
    } finally {
      setSending(false);
    }
  };

  return (
    <View style={styles.detail}>
      <Facts>
        <Fact label="Order" value={`#${refund.order.orderNo} · ${refund.order.label}`} />
        <Fact label="Business" value={refund.business} />
        <Fact label="Asked for" value={formatDateTime(refund.at)} />
        <Fact label="Customer told to expect it by" value={formatDateTime(refund.expectedBy)} warn={refund.overdue} />
        <Fact label="Sent to Cashfree" value={`${refund.attempts} ${refund.attempts === 1 ? 'time' : 'times'}`} warn={refund.attempts > 1} />
        {refund.lastTriedAt ? <Fact label="Last tried" value={timeAgo(refund.lastTriedAt)} /> : null}
        <Fact label="Refund ID" value={refund.id} />
      </Facts>
      {refund.reason ? <Note>{refund.reason}</Note> : null}
      {refund.lastError ? <Note tone="danger">{`Cashfree said: ${refund.lastError}`}</Note> : null}
      {canManage ? (
        <PrimaryButton label={refund.status === 'failed' ? 'Send it again' : 'Check with Cashfree now'} variant="outline" onPress={send} loading={sending} />
      ) : (
        <Note>This needs the “Refund and settle orders” permission.</Note>
      )}
      {error ? <ErrorBanner message={error} /> : null}
    </View>
  );
}

function Refunds({ status }: { status: 'failed' | 'pending' }) {
  const token = useAuthToken();
  const list = usePaginated(() => AdminService.refunds(token, status));
  const [open, setOpen] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  if (list.loading) return <Loading />;
  if (list.error && list.items.length === 0) {
    return <EmptyState icon="cloud-offline-outline" title="Could not load refunds" message={errorText(list.error)} actionLabel="Try again" onAction={list.retry} />;
  }

  const sent = (after: StaffRefund) => {
    if (after.status === status) {
      list.setItems((items) => items.map((x) => (x.id === after.id ? after : x)));
      setDone(after.status === 'failed' ? 'Cashfree turned it down again.' : 'Still on its way. It is checked again every few minutes.');
      return;
    }
    setOpen(null);
    list.setItems((items) => items.filter((x) => x.id !== after.id));
    setDone(
      {
        done: `${money(after.amount)} went back to ${after.customer.name}.`,
        pending: `Sent. ${money(after.amount)} is on its way to ${after.customer.name}.`,
        failed: 'Cashfree turned it down.',
      }[after.status],
    );
  };

  return (
    <FlatList
      data={list.items}
      keyExtractor={(r) => r.id}
      contentContainerStyle={consoleStyles.list}
      refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={Brand.primarySoft} />}
      ListHeaderComponent={done ? <Note>{done}</Note> : null}
      ListEmptyComponent={<EmptyState icon="wallet-outline" title={status === 'failed' ? 'No failed refunds.' : 'No refunds on the way.'} />}
      renderItem={({ item: r }) => {
        const expanded = open === r.id;
        const failed = r.status === 'failed';
        return (
          <Card>
            <Row
              name={r.customer.name}
              title={`${money(r.amount)} · ${r.customer.name}`}
              subtitle={[r.overdue ? 'Overdue' : null, `#${r.order.orderNo}`, r.business, timeAgo(r.at)].filter(Boolean).join(' · ')}
              right={<Badge label={failed ? 'Failed' : 'On the way'} tone={failed ? 'error' : 'neutral'} />}
              onPress={() => setOpen(expanded ? null : r.id)}
            />
            {expanded ? <RefundDetail refund={r} onSent={sent} /> : null}
          </Card>
        );
      }}
    />
  );
}

function Unmatched() {
  const token = useAuthToken();
  const list = usePaginated(() => AdminService.unmatchedPayments(token));

  if (list.loading) return <Loading />;
  if (list.error && list.items.length === 0) {
    return <EmptyState icon="cloud-offline-outline" title="Could not load payments" message={errorText(list.error)} actionLabel="Try again" onAction={list.retry} />;
  }

  return (
    <FlatList
      data={list.items}
      keyExtractor={(e) => e.id}
      contentContainerStyle={consoleStyles.list}
      refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={Brand.primarySoft} />}
      ListEmptyComponent={<EmptyState icon="receipt-outline" title="Every payment belongs to an order." />}
      renderItem={({ item: e }) => (
        <Card>
          <Facts>
            <Fact label="Cashfree order" value={e.gatewayOrderId} />
            <Fact label="Event" value={e.type} />
            {e.amount !== null ? <Fact label="Amount" value={money(e.amount)} /> : null}
            <Fact label="Last sent" value={formatDateTime(e.lastAt)} />
            <Fact label="Times sent" value={String(e.count)} />
          </Facts>
        </Card>
      )}
    />
  );
}

/** Refunds Cashfree turned down, to send again; those still on their way; and payments no order has. */
export function RefundsScreen() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('failed');

  return (
    <SafeAreaView style={styles.container}>
      <View style={consoleStyles.pad}>
        <ScreenHeader title="Refunds" onBack={() => router.back()} />
      </View>
      <View style={styles.controls}>
        <SegmentedTabs options={TABS} value={tab} onChange={setTab} />
      </View>
      {tab === 'unmatched' ? <Unmatched /> : <Refunds key={tab} status={tab} />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Brand.bg },
  controls: { gap: Spacing.two, paddingHorizontal: Spacing.three, paddingBottom: Spacing.two },
  detail: { gap: Spacing.three, paddingTop: Spacing.two },
});
