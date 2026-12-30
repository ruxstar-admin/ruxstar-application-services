import { useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SegmentedTabs } from '@/components/ui/SegmentedTabs';
import { Skeleton } from '@/components/ui/Skeleton';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Spacing } from '@/constants/theme';
import { useCan } from '@/features/admin/access';
import { Card, Fact, Facts, ListFooter, errorText } from '@/features/admin/components/parts';
import { dayText, paiseOf } from '@/features/events/lib/events';
import { money } from '@/features/vendor/lib/pod';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePaginated } from '@/hooks/use-paginated';
import { withActionKey } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { ConsoleHallsService } from '@/services/hall-service';
import type { ConsoleDeposit, DepositsView } from '@/types/halls';

const VIEWS: { key: DepositsView; label: string }[] = [
  { key: 'open', label: 'To decide' },
  { key: 'decided', label: 'Decided' },
];

function Deposit({ item, onDone }: { item: ConsoleDeposit; onDone: () => void }) {
  const token = useAuthToken();
  const canManage = useCan('orders.manage');
  const { deposit } = item;
  const asked = deposit.claim?.amount ?? 0;
  const [open, setOpen] = useState(false);
  const [rupees, setRupees] = useState(String(asked / 100));
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const keep = Number(rupees) === 0 ? 0 : paiseOf(rupees);
  const fits = keep !== null && keep >= 0 && keep <= asked;
  const why = note.trim();

  const decide = async () => {
    if (!fits) return;
    setBusy(true);
    setFailure(null);
    const body = { keep, note: why };
    try {
      await withActionKey('hall-deposit-decide', { id: item.id, ...body }, (idempotencyKey) => ConsoleHallsService.decideDeposit(token, item.id, body, { idempotencyKey }));
      Feedback.success();
      onDone();
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <Facts>
        <Fact label="Booking" value={`#${item.orderNo} · ${item.hall}, ${item.venue.name}`} />
        <Fact label="Business" value={item.business.name} />
        <Fact label="Customer" value={item.customer.name} />
        <Fact label="Event ended" value={dayText(item.endAt)} />
        <Fact label="Deposit" value={money(deposit.amount)} />
        {deposit.claim ? <Fact label="Asked to keep" value={`${money(asked)}: ${deposit.claim.reason}`} warn={deposit.state === 'claimed'} /> : null}
        {deposit.state === 'returned' ? <Fact label="Decision" value={`Venue kept ${money(deposit.kept)}${deposit.note ? `: ${deposit.note}` : ''}`} /> : null}
      </Facts>
      {canManage && deposit.state === 'claimed' ? (
        open ? (
          <View style={styles.form}>
            <InputField
              label="Venue keeps (₹)"
              value={rupees}
              onChangeText={setRupees}
              keyboardType="decimal-pad"
              maxLength={9}
              hint={fits ? `${money(deposit.amount - keep)} goes back to the customer` : undefined}
              error={fits ? undefined : `At most ${money(asked)}`}
            />
            <InputField label="Why? The customer and the venue see it." value={note} onChangeText={setNote} multiline maxLength={300} showCount placeholder="For example: the photos show both lights broken." />
            {failure ? <ErrorBanner message={failure} /> : null}
            <PrimaryButton label="Save the decision" loading={busy} disabled={!fits || why.length < 5} onPress={() => void decide()} />
            <TextLink muted label="Not now" onPress={() => setOpen(false)} />
          </View>
        ) : (
          <TextLink label="Decide" onPress={() => setOpen(true)} />
        )
      ) : null}
    </Card>
  );
}

function List({ view }: { view: DepositsView }) {
  const token = useAuthToken();
  const list = usePaginated((cursor) => ConsoleHallsService.deposits(token, view, cursor));
  if (list.loading) return <Skeleton height={180} radius={18} style={styles.skeleton} />;
  if (list.error && !list.items.length) return <EmptyState icon="cloud-offline-outline" title="Could not load deposits" actionLabel="Try again" onAction={list.retry} />;
  return (
    <FlatList
      data={list.items}
      keyExtractor={(d) => d.id}
      contentContainerStyle={styles.list}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={Brand.primarySoft} />}
      onEndReached={list.loadMore}
      onEndReachedThreshold={0.5}
      ListEmptyComponent={
        <EmptyState
          icon="business-outline"
          title={view === 'open' ? 'Nothing to decide' : 'No decisions yet'}
          message={view === 'open' ? 'When a venue reports damage after an event, it shows up here.' : 'Deposits you’ve decided show up here.'}
        />
      }
      ListFooterComponent={<ListFooter list={list} />}
      renderItem={({ item }) => <Deposit item={item} onDone={list.refresh} />}
    />
  );
}

/** Function hall deposits a venue asked to keep for damage: what it said, and how much of it goes back. */
export function ConsoleDepositsScreen() {
  const router = useRouter();
  const [view, setView] = useState<DepositsView>('open');
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <ScreenHeader title="Hall deposits" onBack={() => router.back()} />
        <SegmentedTabs options={VIEWS} value={view} onChange={setView} />
      </View>
      <List key={view} view={view} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Brand.bg },
  header: { gap: Spacing.two, paddingHorizontal: Spacing.three, paddingBottom: Spacing.two },
  list: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.five, gap: Spacing.two, flexGrow: 1 },
  skeleton: { marginHorizontal: Spacing.three },
  form: { gap: Spacing.two },
});
