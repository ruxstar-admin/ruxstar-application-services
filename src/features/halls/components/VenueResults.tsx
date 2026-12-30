import { useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Dropdown } from '@/components/ui/Dropdown';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { Brand, Spacing } from '@/constants/theme';
import { noMatches } from '@/features/discover/lib/no-matches';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePlaceCity } from '@/stores/place-store';
import { usePaginated } from '@/hooks/use-paginated';
import { dayText } from '@/features/events/lib/events';
import { stripDays } from '@/lib/booking/days';
import { fromIst } from '@/lib/dates';
import { HallsService } from '@/services/hall-service';
import type { VenueFilters } from '@/types/halls';
import { VenueCardView } from './VenueCardView';

/** Days offered in the date filter. */
const DATE_DAYS = 60;

const GUESTS = [
  { key: 'any', label: 'Any size' },
  { key: '50', label: '50+ guests' },
  { key: '100', label: '100+ guests' },
  { key: '250', label: '250+ guests' },
  { key: '500', label: '500+ guests' },
  { key: '1000', label: '1,000+ guests' },
] as const;

/** What the venue has: one of these, or together. */
const HAS = [
  { key: 'any', label: 'Has anything' },
  { key: 'parking', label: 'Parking' },
  { key: 'ac', label: 'AC' },
  { key: 'catering', label: 'Catering' },
  { key: 'parking,ac', label: 'Parking and AC' },
  { key: 'parking,ac,catering', label: 'All three' },
] as const;

function Cards({ filters, onClear }: { filters: VenueFilters; onClear: () => void }) {
  const router = useRouter();
  const token = useAuthToken();
  const list = usePaginated((cursor) => HallsService.list(token, filters, cursor));

  if (list.loading) {
    return (
      <View style={styles.skeletons}>
        {[0, 1].map((i) => (
          <View key={i} style={styles.skeletonCard}>
            <Skeleton height={190} radius={18} />
            <Skeleton height={16} width="65%" />
            <Skeleton height={12} width="40%" />
          </View>
        ))}
      </View>
    );
  }
  if (list.error && !list.items.length) {
    return <EmptyState icon="cloud-offline-outline" title="Could not load venues" message="Check your connection and try again." actionLabel="Try again" onAction={list.retry} />;
  }
  return (
    <FlatList
      data={list.items}
      keyExtractor={(v) => v.id}
      contentContainerStyle={styles.list}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={Brand.primarySoft} />}
      onEndReached={list.loadMore}
      onEndReachedThreshold={0.5}
      initialNumToRender={4}
      windowSize={7}
      ListEmptyComponent={
        <EmptyState
          icon="business-outline"
          {...noMatches(Boolean(filters.q || filters.guests || filters.date || filters.parking || filters.ac || filters.catering), filters.city, { match: 'No venues match', hint: 'Try another size, date or name.', none: 'No venues yet', later: 'Function halls and banquets show up here as soon as they open for bookings.' }, onClear)}
        />
      }
      ListFooterComponent={list.loadingMore ? <ActivityIndicator color={Brand.primarySoft} style={styles.footer} /> : null}
      renderItem={({ item }) => <VenueCardView venue={item} onPress={() => router.push({ pathname: '/(customer)/halls/[id]', params: { id: item.id } })} />}
    />
  );
}

/** Function halls and banquets taking bookings, for Discover: by city, guests and a free date; the search box matches names. */
export function VenueResults({ q, onClear }: { q: string; onClear: () => void }) {
  const city = usePlaceCity();
  const [guests, setGuests] = useState<(typeof GUESTS)[number]['key']>('any');
  const [has, setHas] = useState<(typeof HAS)[number]['key']>('any');
  const [date, setDate] = useState('any');
  const [dates] = useState(() => [
    { key: 'any', label: 'Any date' },
    ...stripDays(DATE_DAYS, Date.now()).map((d, i) => ({ key: d.key, label: i < 2 ? d.label : dayText(fromIst(d.key, '12:00')) })),
  ]);

  const filters: VenueFilters = {
    ...(q ? { q } : {}),
    ...(city ? { city } : {}),
    ...(guests !== 'any' ? { guests: Number(guests) } : {}),
    ...(date !== 'any' ? { date } : {}),
    ...(has !== 'any' ? Object.fromEntries(has.split(',').map((k) => [k, true])) : {}),
  };
  return (
    <>
      <View style={styles.bar}>
        <Dropdown title="Guests" options={GUESTS} value={guests} onChange={setGuests} icon="people-outline" />
        <Dropdown title="Date" options={dates} value={date} onChange={setDate} icon="calendar-outline" />
        <Dropdown title="Has" options={HAS} value={has} onChange={setHas} icon="options-outline" />
      </View>
      <Cards
        key={`${q}|${city}|${guests}|${date}|${has}`}
        filters={filters}
        onClear={() => {
          setGuests('any');
          setDate('any');
          setHas('any');
          onClear();
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.two, paddingHorizontal: Spacing.three },
  list: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.five, gap: Spacing.three, flexGrow: 1 },
  skeletons: { paddingHorizontal: Spacing.three, gap: Spacing.four },
  skeletonCard: { gap: Spacing.two },
  footer: { paddingVertical: Spacing.three },
});
