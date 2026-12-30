import { useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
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
import { appointmentsOf } from '@/services/appointment-service';
import type { Appointment, ApptModule } from '@/types/appointments';
import type { MyBookingsView } from '@/types/turf';
import { MyTokens } from '../components/Tokens';
import { WORDS, appointmentState, patientText } from '../lib/appointments';

const VIEWS = [
  { key: 'current', label: 'Upcoming' },
  { key: 'past', label: 'Past' },
] as const;

const linesOf = (b: Appointment, module: ApptModule) =>
  [
    slotWhen(b.startAt, b.endAt),
    b.services.map((s) => s.name).join(', '),
    b.patient && !b.patient.forSelf ? `For ${patientText(b.patient)}` : null,
    appointmentState(b, 'customer', WORDS[module]),
  ].filter((l): l is string => !!l);

function List({ module, view }: { module: ApptModule; view: MyBookingsView }) {
  const router = useRouter();
  const token = useAuthToken();
  const words = WORDS[module];
  const list = usePaginated((cursor) => appointmentsOf(module).bookings(token, view, cursor));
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
  if (list.error && !list.items.length) return <EmptyState icon="cloud-offline-outline" title="Could not load your appointments" actionLabel="Try again" onAction={list.retry} />;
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
          icon={words.icon}
          title={view === 'current' ? 'No appointments coming up' : 'No past appointments'}
          message={view === 'current' ? `Appointments you book at a ${words.place} show up here.` : undefined}
          actionLabel={view === 'current' ? `Find a ${words.place}` : undefined}
          onAction={view === 'current' ? () => router.push({ pathname: '/(customer)/(tabs)/discover', params: { category: module } }) : undefined}
        />
      }
      renderItem={({ item }) => (
        <BookingRow
          at={item.startAt}
          title={item.place.name}
          lines={linesOf(item, module)}
          badge={item.status === 'confirmed' ? null : BOOKING_STATUS[item.status]}
          onPress={() => router.push({ pathname: '/(customer)/appointments/[module]/booking/[id]', params: { module, id: item.id } })}
        />
      )}
    />
  );
}

/** Your salon or clinic appointments: ones still to come, then past ones. */
export function MyAppointmentsScreen({ module }: { module: ApptModule }) {
  const router = useRouter();
  const [view, setView] = useState<MyBookingsView>('current');
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <ScreenHeader title={`Your ${WORDS[module].place} appointments`} onBack={() => router.back()} />
        <SegmentedTabs options={VIEWS} value={view} onChange={setView} />
        {view === 'current' ? <MyTokens module={module} /> : null}
      </View>
      <List key={view} module={module} view={view} />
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
