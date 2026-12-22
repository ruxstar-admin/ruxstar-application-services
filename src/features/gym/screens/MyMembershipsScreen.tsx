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
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePaginated } from '@/hooks/use-paginated';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { istDayKey } from '@/lib/booking/days';
import { GymService } from '@/services/gym-service';
import type { Membership, MyMembershipsView } from '@/types/gym';
import { MEMBERSHIP_STATE, cancelledText, dayRangeText, daysLeftText } from '../lib/gym';

const TABS = [
  { key: 'current', label: 'Current' },
  { key: 'past', label: 'Past' },
] as const;

const linesOf = (m: Membership, today: string) =>
  [
    `${m.plan.kind === 'trial' ? `${m.plan.days}-day trial` : m.plan.label} · ${dayRangeText(m.startDate, m.endDate)}`,
    m.status === 'confirmed' ? daysLeftText(m, today) : null,
    cancelledText(m, 'customer'),
  ].filter((l): l is string => !!l);

function Memberships({ view }: { view: MyMembershipsView }) {
  const router = useRouter();
  const token = useAuthToken();
  const [today] = useState(() => istDayKey(Date.now()));
  const list = usePaginated((cursor) => GymService.memberships(token, view, cursor));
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
  if (list.error && !list.items.length) return <EmptyState icon="cloud-offline-outline" title="Could not load your memberships" actionLabel="Try again" onAction={list.retry} />;
  return (
    <FlatList
      data={list.items}
      keyExtractor={(m) => m.id}
      contentContainerStyle={styles.list}
      refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={Brand.primarySoft} />}
      onEndReached={list.loadMore}
      onEndReachedThreshold={0.5}
      ListFooterComponent={list.loadingMore ? <ActivityIndicator color={Brand.primarySoft} style={styles.footer} /> : null}
      ListEmptyComponent={
        <EmptyState
          icon="barbell-outline"
          title={view === 'current' ? 'No gym memberships' : 'No past memberships'}
          message={view === 'current' ? 'Memberships, day passes and trials you buy show up here, with your pass for the desk.' : undefined}
          actionLabel={view === 'current' ? 'Find a gym' : undefined}
          onAction={view === 'current' ? () => router.push({ pathname: '/(customer)/(tabs)/discover', params: { category: 'gym' } }) : undefined}
        />
      }
      renderItem={({ item }) => (
        <BookingRow
          at={item.startAt}
          title={item.gym.name}
          lines={linesOf(item, today)}
          badge={MEMBERSHIP_STATE[item.state]}
          onPress={() => router.push({ pathname: '/(customer)/gym/membership/[id]', params: { id: item.id } })}
        />
      )}
    />
  );
}

/** Your gym memberships: current ones (unpaid, running or still to start), then past ones. */
export function MyMembershipsScreen() {
  const router = useRouter();
  const [tab, setTab] = useState<MyMembershipsView>('current');
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <ScreenHeader title="Your gym memberships" onBack={() => router.back()} />
        <SegmentedTabs options={TABS} value={tab} onChange={setTab} />
      </View>
      <Memberships key={tab} view={tab} />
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
