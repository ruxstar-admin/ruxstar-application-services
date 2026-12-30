import { useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Dropdown, DropdownRow } from '@/components/ui/Dropdown';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { Brand, Spacing } from '@/constants/theme';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePaginated } from '@/hooks/use-paginated';
import { EventsService } from '@/services/events-service';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { TextLink } from '@/components/ui/TextLink';
import { useAsyncResource } from '@/hooks/use-async-resource';
import type { EventFilters, EventKind } from '@/types/events';
import { KINDS, KIND_LABEL, WHEN_LABEL, istDays, whenRange, type When } from '../lib/events';
import { usePlaceCity } from '@/stores/place-store';
import { EventAlerts } from './EventAlerts';
import { EventCardView } from './EventCardView';

type Kind = 'all' | EventKind;
const KIND_CHIPS: { key: Kind; label: string }[] = [{ key: 'all', label: 'All events' }, ...KINDS.map((k) => ({ key: k, label: KIND_LABEL[k] }))];

const WHEN_CHIPS = (Object.keys(WHEN_LABEL) as When[]).map((key) => ({ key, label: WHEN_LABEL[key] }));
type Price = 'all' | 'free' | 'paid';
const PRICE_CHIPS: { key: Price; label: string }[] = [
  { key: 'all', label: 'Free and paid' },
  { key: 'free', label: 'Free' },
  { key: 'paid', label: 'Paid' },
];
const NO_DAY = '';

function CreateEvent() {
  const router = useRouter();
  return <PrimaryButton label="Create event" variant="outline" onPress={() => router.push('/(customer)/events/new')} />;
}

function Cards({ filters, onReset }: { filters: EventFilters; onReset: () => void }) {
  const router = useRouter();
  const token = useAuthToken();
  const list = usePaginated((cursor) => EventsService.list(token, filters, cursor));

  if (list.loading) {
    return (
      <View style={styles.skeletons}>
        {[0, 1].map((i) => (
          <View key={i} style={styles.skeletonCard}>
            <Skeleton height={190} radius={18} />
            <Skeleton height={16} width="70%" />
            <Skeleton height={12} width="45%" />
          </View>
        ))}
      </View>
    );
  }
  if (list.error && !list.items.length) {
    return <EmptyState icon="cloud-offline-outline" title="Could not load events" message="Check your connection and try again." actionLabel="Try again" onAction={list.retry} />;
  }
  const filtered = Object.keys(filters).some((k) => k !== 'city');
  return (
    <FlatList
      data={list.items}
      keyExtractor={(e) => e.id}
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
        <View style={styles.empty}>
          <EmptyState
            icon="calendar-outline"
            title={filtered ? 'No events match' : filters.city ? `No events in ${filters.city} yet` : 'No events coming up'}
            message={
              filtered
                ? 'Try fewer filters or another name, or get told when something new is on.'
                : 'Concerts, matches and meetups on Ruxstar show up here as soon as they go on sale.'
            }
            actionLabel={filtered ? 'Clear filters' : undefined}
            onAction={filtered ? onReset : undefined}
          />
          <CreateEvent />
          <EventAlerts />
        </View>
      }
      ListFooterComponent={list.loadingMore ? <ActivityIndicator color={Brand.primarySoft} style={styles.footer} /> : null}
      renderItem={({ item }) => <EventCardView event={item} onPress={() => router.push({ pathname: '/(customer)/events/[id]', params: { id: item.id } })} />}
    />
  );
}

/** What's on, soonest first, for Discover: filter by kind, date, college and price; the search box matches titles, organisers and cities. Same as the website. */
export function EventResults({ q, onClear }: { q: string; onClear: () => void }) {
  const city = usePlaceCity();
  const [kind, setKind] = useState<Kind>('all');
  const [when, setWhen] = useState<When>('any');
  const [day, setDay] = useState(NO_DAY);
  const [college, setCollege] = useState('all');
  const [price, setPrice] = useState<Price>('all');
  const token = useAuthToken();
  const router = useRouter();
  const { data: colleges } = useAsyncResource(() => EventsService.colleges(token));
  const [days] = useState(() => [{ key: NO_DAY, label: 'Which day' }, ...istDays(120)]);
  const filters: EventFilters = {
    ...(q ? { q } : {}),
    ...(city ? { city } : {}),
    ...(kind !== 'all' ? { kind } : {}),
    ...whenRange(when, day),
    ...(college !== 'all' ? { institutionId: college } : {}),
    ...(price !== 'all' ? { price } : {}),
  };
  const picked = kind !== 'all' || when !== 'any' || college !== 'all' || price !== 'all';
  const reset = () => {
    setKind('all');
    setWhen('any');
    setDay(NO_DAY);
    setCollege('all');
    setPrice('all');
  };
  return (
    <>
      <DropdownRow>
        <Dropdown title="Kind of event" options={KIND_CHIPS} value={kind} onChange={setKind} />
        <Dropdown title="When" options={WHEN_CHIPS} value={when} onChange={setWhen} />
        {when === 'day' ? <Dropdown title="Which day" options={days} value={day} onChange={setDay} /> : null}
        {colleges?.length ? (
          <Dropdown title="College" options={[{ key: 'all', label: 'All colleges' }, ...colleges.map((c) => ({ key: c.id, label: c.name }))]} value={college} onChange={setCollege} />
        ) : null}
        <Dropdown title="Price" options={PRICE_CHIPS} value={price} onChange={setPrice} />
      </DropdownRow>
      <View style={styles.links}>
        <TextLink label="Create event" onPress={() => router.push('/(customer)/events/new')} />
        {picked ? <TextLink muted label="Clear filters" onPress={reset} /> : null}
      </View>
      <Cards
        key={JSON.stringify(filters)}
        filters={filters}
        onReset={() => {
          reset();
          onClear();
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.five, gap: Spacing.three, flexGrow: 1 },
  skeletons: { paddingHorizontal: Spacing.three, gap: Spacing.four },
  skeletonCard: { gap: Spacing.two },
  empty: { gap: Spacing.three },
  links: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: Spacing.three },
  footer: { paddingVertical: Spacing.three },
});
