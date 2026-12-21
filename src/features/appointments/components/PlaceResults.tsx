import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Dropdown } from '@/components/ui/Dropdown';
import { EmptyState } from '@/components/ui/EmptyState';
import { InputField } from '@/components/ui/InputField';
import { Skeleton } from '@/components/ui/Skeleton';
import { Brand, Spacing } from '@/constants/theme';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePaginated } from '@/hooks/use-paginated';
import { appointmentsOf } from '@/services/appointment-service';
import type { ApptModule, PlaceFilters } from '@/types/appointments';
import { WORDS } from '../lib/appointments';
import { PlaceCardView } from './PlaceCardView';

/** Waits this long after the last keystroke before filtering by city. */
const CITY_DELAY_MS = 350;
/** Women or men also finds unisex salons. */
const FOR = [
  { key: 'all', label: 'Everyone' },
  { key: 'women', label: 'Women' },
  { key: 'men', label: 'Men' },
] as const;

function Cards({ module, filters }: { module: ApptModule; filters: PlaceFilters }) {
  const router = useRouter();
  const token = useAuthToken();
  const words = WORDS[module];
  const list = usePaginated((cursor) => appointmentsOf(module).list(token, filters, cursor));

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
    return <EmptyState icon="cloud-offline-outline" title={`Could not load ${words.places}`} message="Check your connection and try again." actionLabel="Try again" onAction={list.retry} />;
  }
  const searching = Boolean(filters.q || filters.category || filters.city || filters.audience);
  return (
    <FlatList
      data={list.items}
      keyExtractor={(p) => p.id}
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
          icon={words.icon}
          title={searching ? `No ${words.places} match` : `No ${words.places} yet`}
          message={searching ? 'Try another kind or city.' : `${words.Place}s show up here as soon as they open for bookings.`}
        />
      }
      ListFooterComponent={list.loadingMore ? <ActivityIndicator color={Brand.primarySoft} style={styles.footer} /> : null}
      renderItem={({ item }) => <PlaceCardView place={item} onPress={() => router.push({ pathname: '/(customer)/appointments/[module]/[id]', params: { module, id: item.id } })} />}
    />
  );
}

/** Salons or clinics taking bookings, for Discover: by what they do and by city, salons also by who they serve; the search box matches names. */
export function PlaceResults({ module, q }: { module: ApptModule; q: string }) {
  const token = useAuthToken();
  const categories = useAsyncResource(() => appointmentsOf(module).categories(token), `${module}-categories`);
  const [category, setCategory] = useState('all');
  const [audience, setAudience] = useState<(typeof FOR)[number]['key']>('all');
  const [cityText, setCityText] = useState('');
  const [city, setCity] = useState('');

  useEffect(() => {
    const t = setTimeout(() => setCity(cityText.trim()), CITY_DELAY_MS);
    return () => clearTimeout(t);
  }, [cityText]);

  const kinds = [{ key: 'all', label: module === 'salon' ? 'All services' : 'All specialities' }, ...(categories.data ?? []).map((c) => ({ key: c.key, label: c.name }))];
  const filters: PlaceFilters = {
    ...(q ? { q } : {}),
    ...(category !== 'all' ? { category } : {}),
    ...(module === 'salon' && audience !== 'all' ? { audience } : {}),
    ...(city ? { city } : {}),
  };
  return (
    <>
      <View style={styles.bar}>
        <View style={styles.city}>
          <InputField value={cityText} onChangeText={setCityText} placeholder="Any city" autoCorrect={false} accessibilityLabel="City" />
        </View>
        <Dropdown title={module === 'salon' ? 'Service' : 'Speciality'} options={kinds} value={category} onChange={setCategory} />
        {module === 'salon' ? <Dropdown title="For" options={FOR} value={audience} onChange={setAudience} /> : null}
      </View>
      <Cards key={`${module}|${q}|${category}|${audience}|${city}`} module={module} filters={filters} />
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
