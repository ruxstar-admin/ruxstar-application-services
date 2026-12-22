import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Dropdown, DropdownRow, FilterButton } from '@/components/ui/Dropdown';
import { EmptyState } from '@/components/ui/EmptyState';
import { InputField } from '@/components/ui/InputField';
import { Skeleton } from '@/components/ui/Skeleton';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePaginated } from '@/hooks/use-paginated';
import { GymService } from '@/services/gym-service';
import type { GymFacility, GymFilters } from '@/types/gym';
import type { Point } from '@/types/turf';
import { FACILITIES, FACILITY } from '../lib/gym';
import { locateMe } from '../lib/locate';
import { GymCardView } from './GymCardView';

/** Waits this long after the last keystroke before filtering by city. */
const CITY_DELAY_MS = 350;
const NEAR_KM = 10;

const FACILITY_OPTIONS: { key: GymFacility | 'any'; label: string }[] = [{ key: 'any', label: 'Any facility' }, ...FACILITIES.map((f) => ({ key: f, label: FACILITY[f].label }))];
const WHO = [
  { key: 'all', label: 'Everyone' },
  { key: 'women', label: 'Women only' },
] as const;

function Cards({ filters }: { filters: GymFilters }) {
  const router = useRouter();
  const token = useAuthToken();
  const list = usePaginated((cursor) => GymService.list(token, filters, cursor));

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
    return <EmptyState icon="cloud-offline-outline" title="Could not load gyms" message="Check your connection and try again." actionLabel="Try again" onAction={list.retry} />;
  }
  const near = filters.lat !== undefined;
  const searching = Boolean(filters.q || filters.city || filters.facility || filters.womenOnly || near);
  return (
    <FlatList
      data={list.items}
      keyExtractor={(g) => g.id}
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
          icon="barbell-outline"
          title={near ? `No gyms within ${NEAR_KM} km` : searching ? 'No gyms match' : 'No gyms yet'}
          message={near ? 'Turn off Near me to search by city instead.' : searching ? 'Try another city or facility.' : 'Gyms and fitness centres show up here as soon as they take members.'}
        />
      }
      ListFooterComponent={list.loadingMore ? <ActivityIndicator color={Brand.primarySoft} style={styles.footer} /> : null}
      renderItem={({ item }) => <GymCardView gym={item} onPress={() => router.push({ pathname: '/(customer)/gym/[id]', params: { id: item.id } })} />}
    />
  );
}

/** Gyms taking members, for Discover: by city or near the phone, a facility and women-only; the search box matches names. */
export function GymResults({ q }: { q: string }) {
  const [cityText, setCityText] = useState('');
  const [city, setCity] = useState('');
  const [facility, setFacility] = useState<GymFacility | 'any'>('any');
  const [who, setWho] = useState<(typeof WHO)[number]['key']>('all');
  const [here, setHere] = useState<Point | null>(null);
  const [locating, setLocating] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setCity(cityText.trim()), CITY_DELAY_MS);
    return () => clearTimeout(t);
  }, [cityText]);

  const toggleNear = async () => {
    setNote(null);
    if (here) return setHere(null);
    setLocating(true);
    const found = await locateMe();
    setLocating(false);
    if ('point' in found) setHere(found.point);
    else setNote(found.problem);
  };

  const filters: GymFilters = {
    ...(q ? { q } : {}),
    ...(city ? { city } : {}),
    ...(facility !== 'any' ? { facility } : {}),
    ...(who === 'women' ? { womenOnly: true } : {}),
    ...(here ? { lat: here.lat, lng: here.lng, radiusKm: NEAR_KM } : {}),
  };
  return (
    <>
      <View style={styles.bar}>
        <View style={styles.city}>
          <InputField value={cityText} onChangeText={setCityText} placeholder="Any city" autoCorrect={false} accessibilityLabel="City" />
        </View>
      </View>
      <DropdownRow>
        <FilterButton label={locating ? 'Finding you…' : 'Near me'} active={!!here} onPress={toggleNear} icon="navigate-outline" />
        <Dropdown title="Facility" options={FACILITY_OPTIONS} value={facility} onChange={setFacility} icon="barbell-outline" />
        <Dropdown title="Who for" options={WHO} value={who} onChange={setWho} icon="people-outline" />
      </DropdownRow>
      {note ? <Text style={styles.note}>{note}</Text> : null}
      <Cards key={`${q}|${city}|${facility}|${who}|${here ? `${here.lat},${here.lng}` : ''}`} filters={filters} />
    </>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, paddingHorizontal: Spacing.three },
  city: { flex: 1 },
  note: { ...Typography.caption, color: Brand.warning, paddingHorizontal: Spacing.three },
  list: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.five, gap: Spacing.three, flexGrow: 1 },
  skeletons: { paddingHorizontal: Spacing.three, gap: Spacing.four },
  skeletonCard: { gap: Spacing.two },
  footer: { paddingVertical: Spacing.three },
});
