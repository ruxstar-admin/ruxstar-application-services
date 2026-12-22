import { useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { FilterButton } from '@/components/ui/Dropdown';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SegmentedTabs } from '@/components/ui/SegmentedTabs';
import { Skeleton } from '@/components/ui/Skeleton';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Spacing } from '@/constants/theme';
import { errorText } from '@/features/events/lib/messages';
import { BookingRow } from '@/features/turf/components/BookingRow';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePaginated } from '@/hooks/use-paginated';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { withActionKey } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { HallsService } from '@/services/hall-service';
import type { HallBooking, HallVisit, MyVisitsView } from '@/types/halls';
import type { MyBookingsView } from '@/types/turf';
import { VisitCard } from '../components/VisitCard';
import { balanceText, BOOKING_STATUS, bookingState, bookingWhen } from '../lib/halls';

type Tab = MyBookingsView | 'visits';

const TABS = [
  { key: 'current', label: 'Upcoming' },
  { key: 'past', label: 'Past' },
  { key: 'visits', label: 'Site visits' },
] as const;

const linesOf = (b: HallBooking) =>
  [bookingWhen(b), b.hall.name, b.status === 'confirmed' ? balanceText(b.payment) : null, bookingState(b, 'customer')].filter((l): l is string => !!l);

function Loading() {
  return (
    <View style={styles.skeletons}>
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} height={84} radius={18} />
      ))}
    </View>
  );
}

function Bookings({ view }: { view: MyBookingsView }) {
  const router = useRouter();
  const token = useAuthToken();
  const list = usePaginated((cursor) => HallsService.bookings(token, view, cursor));
  useRefetchOnFocus(list.refresh);

  if (list.loading) return <Loading />;
  if (list.error && !list.items.length) return <EmptyState icon="cloud-offline-outline" title="Could not load your bookings" actionLabel="Try again" onAction={list.retry} />;
  return (
    <FlatList
      data={list.items}
      keyExtractor={(b) => b.id}
      contentContainerStyle={styles.list}
      refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={Brand.primarySoft} />}
      onEndReached={list.loadMore}
      onEndReachedThreshold={0.5}
      ListFooterComponent={list.loadingMore ? <ActivityIndicator color={Brand.primarySoft} style={styles.footer} /> : null}
      ListEmptyComponent={
        <EmptyState
          icon="business-outline"
          title={view === 'current' ? 'No hall bookings coming up' : 'No past hall bookings'}
          message={view === 'current' ? 'Halls you book for weddings, parties and functions show up here.' : undefined}
          actionLabel={view === 'current' ? 'Find a venue' : undefined}
          onAction={view === 'current' ? () => router.push({ pathname: '/(customer)/(tabs)/discover', params: { category: 'halls' } }) : undefined}
        />
      }
      renderItem={({ item }) => (
        <BookingRow
          at={item.startAt}
          title={item.venue.name}
          lines={linesOf(item)}
          badge={item.status === 'confirmed' ? (item.payment.overdue ? { label: 'Balance overdue', tone: 'error' } : null) : BOOKING_STATUS[item.status]}
          onPress={() => router.push({ pathname: '/(customer)/halls/booking/[id]', params: { id: item.id } })}
        />
      )}
    />
  );
}

const VISIT_VIEWS: { key: MyVisitsView; label: string }[] = [
  { key: 'current', label: 'Coming up' },
  { key: 'past', label: 'Past' },
];

function Visits() {
  const [view, setView] = useState<MyVisitsView>('current');
  return (
    <>
      <View style={styles.views}>
        {VISIT_VIEWS.map((v) => (
          <FilterButton key={v.key} label={v.label} active={view === v.key} onPress={() => setView(v.key)} />
        ))}
      </View>
      <VisitList key={view} view={view} />
    </>
  );
}

function VisitList({ view }: { view: MyVisitsView }) {
  const router = useRouter();
  const token = useAuthToken();
  const list = usePaginated((cursor) => HallsService.visits(token, view, cursor));
  const [cancelling, setCancelling] = useState<HallVisit | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  useRefetchOnFocus(list.refresh);

  const cancel = async (visit: HallVisit) => {
    setBusy(true);
    setFailure(null);
    try {
      const next = await withActionKey('hall-visit-cancel', { id: visit.id }, (idempotencyKey) => HallsService.cancelVisit(token, visit.id, { idempotencyKey }));
      list.setItems((items) => items.map((v) => (v.id === next.id ? next : v)));
      Feedback.success();
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
    } finally {
      setBusy(false);
      setCancelling(null);
    }
  };

  if (list.loading) return <Loading />;
  if (list.error && !list.items.length) return <EmptyState icon="cloud-offline-outline" title="Could not load your site visits" actionLabel="Try again" onAction={list.retry} />;
  return (
    <>
      <FlatList
        data={list.items}
        keyExtractor={(v) => v.id}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={Brand.primarySoft} />}
        onEndReached={list.loadMore}
        onEndReachedThreshold={0.5}
        ListHeaderComponent={failure ? <ErrorBanner message={failure} /> : null}
        ListFooterComponent={list.loadingMore ? <ActivityIndicator color={Brand.primarySoft} style={styles.footer} /> : null}
        ListEmptyComponent={
          view === 'current' ? (
            <EmptyState
              icon="walk-outline"
              title="No site visits coming up"
              message="See a venue before you book: ask for a visit from its page."
              actionLabel="Find a venue"
              onAction={() => router.push({ pathname: '/(customer)/(tabs)/discover', params: { category: 'halls' } })}
            />
          ) : (
            <EmptyState icon="walk-outline" title="No past site visits" message="Visits that are over, declined or cancelled show up here." />
          )
        }
        renderItem={({ item }) => (
          <VisitCard visit={item} viewer="customer">
            <View style={styles.actions}>
              <TextLink label="See the venue" onPress={() => router.push({ pathname: '/(customer)/halls/[id]', params: { id: item.venue.id } })} />
              {item.canCancel ? <TextLink muted label="Cancel visit" onPress={() => setCancelling(item)} /> : null}
            </View>
          </VisitCard>
        )}
      />
      <ConfirmSheet
        visible={!!cancelling}
        title="Cancel this site visit?"
        message="The venue is told you’re not coming."
        confirmLabel="Cancel visit"
        loading={busy}
        onConfirm={() => cancelling && void cancel(cancelling)}
        onCancel={() => setCancelling(null)}
      />
    </>
  );
}

/** Your hall bookings, ones still to come then past ones, and the site visits you asked for. */
export function MyHallBookingsScreen({ initial = 'current' }: { initial?: Tab }) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>(initial);
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <ScreenHeader title="Your hall bookings" onBack={() => router.back()} />
        <SegmentedTabs options={TABS} value={tab} onChange={setTab} />
      </View>
      {tab === 'visits' ? <Visits /> : <Bookings key={tab} view={tab} />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Brand.bg },
  header: { paddingHorizontal: Spacing.three, gap: Spacing.three, paddingBottom: Spacing.three },
  list: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.five, gap: Spacing.three, flexGrow: 1 },
  skeletons: { gap: Spacing.three, paddingHorizontal: Spacing.three },
  footer: { paddingVertical: Spacing.three },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.four, marginTop: Spacing.one },
  views: { flexDirection: 'row', gap: Spacing.two, paddingHorizontal: Spacing.three, paddingBottom: Spacing.three },
});
