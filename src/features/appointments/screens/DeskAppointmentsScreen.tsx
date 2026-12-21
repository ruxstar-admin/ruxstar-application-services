import { useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { EmptyState } from '@/components/ui/EmptyState';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SegmentedTabs } from '@/components/ui/SegmentedTabs';
import { Skeleton } from '@/components/ui/Skeleton';
import { Brand, Spacing } from '@/constants/theme';
import { BookingRow } from '@/features/turf/components/BookingRow';
import { BOOKING_STATUS, slotWhen } from '@/features/turf/lib/turf';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePaginated } from '@/hooks/use-paginated';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { appointmentDeskOf } from '@/services/appointment-service';
import type { ApptModule, DeskAppointment } from '@/types/appointments';
import type { DeskBookingsView } from '@/types/turf';
import { WORDS, appointmentState, patientText } from '../lib/appointments';

const VIEWS = [
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'past', label: 'Past' },
  { key: 'all', label: 'All' },
] as const;

const linesOf = (b: DeskAppointment, module: ApptModule) =>
  [
    slotWhen(b.startAt, b.endAt),
    `${b.services.map((s) => s.name).join(', ')} · ${b.staff.name}`,
    b.patient ? `For ${patientText(b.patient)}` : null,
    appointmentState(b, 'desk', WORDS[module]),
  ].filter((l): l is string => !!l);

function List({ module, placeId, view }: { module: ApptModule; placeId: string; view: DeskBookingsView }) {
  const router = useRouter();
  const token = useAuthToken();
  const list = usePaginated((cursor) => appointmentDeskOf(module).bookings(token, placeId, view, cursor));
  useRefetchOnFocus(list.refresh);

  if (list.loading) {
    return (
      <View style={styles.skeletons}>
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} height={84} radius={18} />
        ))}
      </View>
    );
  }
  if (list.error && !list.items.length) return <EmptyState icon="cloud-offline-outline" title="Could not load the appointments" actionLabel="Try again" onAction={list.retry} />;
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
          icon="receipt-outline"
          title={view === 'upcoming' ? 'No appointments coming up' : 'No appointments yet'}
          message={view === 'upcoming' ? 'Paid appointments still to come show up here.' : undefined}
        />
      }
      renderItem={({ item }) => (
        <BookingRow
          at={item.startAt}
          title={item.customer.name}
          lines={linesOf(item, module)}
          badge={item.status === 'confirmed' ? null : BOOKING_STATUS[item.status]}
          onPress={() => router.push({ pathname: '/(customer)/appointment-desk/[module]/booking/[id]', params: { module, id: item.id } })}
        />
      )}
    />
  );
}

/** A salon's or clinic's appointments for its desk: upcoming soonest first, past and all newest first. */
export function DeskAppointmentsScreen({ module }: { module: ApptModule }) {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [view, setView] = useState<DeskBookingsView>('upcoming');
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <ScreenHeader title="Appointments" onBack={() => router.back()} />
        <SegmentedTabs options={VIEWS} value={view} onChange={setView} />
      </View>
      <List key={view} module={module} placeId={id} view={view} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Brand.bg },
  header: { paddingHorizontal: Spacing.three, gap: Spacing.three, paddingBottom: Spacing.three },
  list: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.five, gap: Spacing.three, flexGrow: 1 },
  skeletons: { gap: Spacing.three, paddingHorizontal: Spacing.three },
  footer: { paddingVertical: Spacing.three },
});
