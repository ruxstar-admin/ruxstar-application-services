import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Dropdown } from '@/components/ui/Dropdown';
import { EmptyState } from '@/components/ui/EmptyState';
import { InputField } from '@/components/ui/InputField';
import { Skeleton } from '@/components/ui/Skeleton';
import { Brand, Spacing } from '@/constants/theme';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePaginated } from '@/hooks/use-paginated';
import { dayText } from '@/features/events/lib/events';
import { stripDays } from '@/lib/booking/days';
import { fromIst } from '@/lib/dates';
import { HallsService } from '@/services/hall-service';
import type { VenueFilters } from '@/types/halls';
import { VenueCardView } from './VenueCardView';

/** Waits this long after the last keystroke before filtering by city. */
const CITY_DELAY_MS = 350;
/** Days offered in the date filter. */
const DATE_DAYS = 60;
/** A date filter drops venues from a page after it's read, so a short page loads the next one straight away. */
const MIN_SHOWN = 4;

const GUESTS = [
  { key: 'any', label: 'Any size' },
  { key: '50', label: '50+ guests' },
  { key: '100', label: '100+ guests' },
  { key: '250', label: '250+ guests' },
  { key: '500', label: '500+ guests' },
  { key: '1000', label: '1,000+ guests' },
] as const;

function Cards({ filters }: { filters: VenueFilters }) {
  const router = useRouter();
  const token = useAuthToken();
  const list = usePaginated((cursor) => HallsService.list(token, filters, cursor));
  const { loading, loadingMore, hasMore, moreFailed, items, loadMore } = list;

  useEffect(() => {
    if (!loading && !loadingMore && !moreFailed && hasMore && items.length < MIN_SHOWN) loadMore();
  }, [loading, loadingMore, moreFailed, hasMore, items.length, loadMore]);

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
  const searching = Boolean(filters.q || filters.city || filters.guests || filters.date);
  const filling = list.hasMore && !list.items.length;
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
        filling ? null : (
          <EmptyState
            icon="business-outline"
            title={searching ? 'No venues match' : 'No venues yet'}
            message={searching ? 'Try another city, size or date.' : 'Function halls and banquets show up here as soon as they open for bookings.'}
          />
        )
      }
      ListFooterComponent={list.loadingMore || filling ? <ActivityIndicator color={Brand.primarySoft} style={styles.footer} /> : null}
      renderItem={({ item }) => <VenueCardView venue={item} onPress={() => router.push({ pathname: '/(customer)/halls/[id]', params: { id: item.id } })} />}
    />
  );
}

/** Function halls and banquets taking bookings, for Discover: by city, guests and a free date; the search box matches names. */
export function VenueResults({ q }: { q: string }) {
  const [cityText, setCityText] = useState('');
  const [city, setCity] = useState('');
  const [guests, setGuests] = useState<(typeof GUESTS)[number]['key']>('any');
  const [date, setDate] = useState('any');
  const [dates] = useState(() => [
    { key: 'any', label: 'Any date' },
    ...stripDays(DATE_DAYS, Date.now()).map((d, i) => ({ key: d.key, label: i < 2 ? d.label : dayText(fromIst(d.key, '12:00')) })),
  ]);

  useEffect(() => {
    const t = setTimeout(() => setCity(cityText.trim()), CITY_DELAY_MS);
    return () => clearTimeout(t);
  }, [cityText]);

  const filters: VenueFilters = {
    ...(q ? { q } : {}),
    ...(city ? { city } : {}),
    ...(guests !== 'any' ? { guests: Number(guests) } : {}),
    ...(date !== 'any' ? { date } : {}),
  };
  return (
    <>
      <View style={styles.bar}>
        <View style={styles.city}>
          <InputField value={cityText} onChangeText={setCityText} placeholder="Any city" autoCorrect={false} accessibilityLabel="City" />
        </View>
        <Dropdown title="Guests" options={GUESTS} value={guests} onChange={setGuests} icon="people-outline" />
        <Dropdown title="Date" options={dates} value={date} onChange={setDate} icon="calendar-outline" />
      </View>
      <Cards key={`${q}|${city}|${guests}|${date}`} filters={filters} />
    </>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, paddingHorizontal: Spacing.three },
  city: { flex: 1 },
  list: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.five, gap: Spacing.three, flexGrow: 1 },
  skeletons: { paddingHorizontal: Spacing.three, gap: Spacing.four },
  skeletonCard: { gap: Spacing.two },
  footer: { paddingVertical: Spacing.three },
});
