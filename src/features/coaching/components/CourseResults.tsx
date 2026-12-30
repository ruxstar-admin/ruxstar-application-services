import { useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Dropdown, DropdownRow, FilterButton } from '@/components/ui/Dropdown';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { noMatches } from '@/features/discover/lib/no-matches';
import { locateMe } from '@/features/gym/lib/locate';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePlaceCity } from '@/stores/place-store';
import { usePaginated } from '@/hooks/use-paginated';
import { CoachingService } from '@/services/coaching-service';
import type { CourseCategory, CourseFilters } from '@/types/coaching';
import type { Point } from '@/types/turf';
import { CATEGORIES, CATEGORY_LABEL } from '../lib/coaching';
import { CourseCardView } from './CourseCardView';

type Where = 'all' | 'offline' | 'online';
const WHERE_CHIPS: { key: Where; label: string }[] = [
  { key: 'all', label: 'In person & online' },
  { key: 'offline', label: 'In person' },
  { key: 'online', label: 'Online' },
];
type Days = 'any' | 'weekend';
const DAY_CHIPS: { key: Days; label: string }[] = [
  { key: 'any', label: 'Any day' },
  { key: 'weekend', label: 'Weekend classes' },
];
/** How far "Near me" looks. */
const NEAR_KM = 10;
type Category = 'all' | CourseCategory;
const CATEGORY_CHIPS: { key: Category; label: string }[] = [{ key: 'all', label: 'All subjects' }, ...CATEGORIES.map((c) => ({ key: c, label: CATEGORY_LABEL[c] }))];

function Cards({ filters, onClear }: { filters: CourseFilters; onClear: () => void }) {
  const router = useRouter();
  const token = useAuthToken();
  const list = usePaginated((cursor) => CoachingService.list(token, filters, cursor));
  const near = filters.lat !== undefined;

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
    return <EmptyState icon="cloud-offline-outline" title="Could not load courses" message="Check your connection and try again." actionLabel="Try again" onAction={list.retry} />;
  }
  return (
    <FlatList
      data={list.items}
      keyExtractor={(c) => c.id}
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
          icon="school-outline"
          {...noMatches(Boolean(filters.q || filters.category || filters.online !== undefined || filters.weekend || near), filters.city, { match: near ? `No classes within ${NEAR_KM} km` : 'No courses match', hint: near ? 'Turn off Near me to see your city instead.' : 'Try another subject, or both in person and online.', none: 'No courses yet', later: 'Tuition, music, dance and more show up here as soon as institutes open batches.' }, onClear)}
        />
      }
      ListFooterComponent={list.loadingMore ? <ActivityIndicator color={Brand.primarySoft} style={styles.footer} /> : null}
      renderItem={({ item }) => <CourseCardView course={item} onPress={() => router.push({ pathname: '/(customer)/coaching/[id]', params: { id: item.id } })} />}
    />
  );
}

/** Courses taking students, for Discover: in person or online, and by subject; the search box matches titles and institutes. */
export function CourseResults({ q, onClear }: { q: string; onClear: () => void }) {
  const city = usePlaceCity();
  const [where, setWhere] = useState<Where>('all');
  const [category, setCategory] = useState<Category>('all');
  const [days, setDays] = useState<Days>('any');
  const [here, setHere] = useState<Point | null>(null);
  const [locating, setLocating] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const toggleNear = async () => {
    setNote(null);
    if (here) return setHere(null);
    setLocating(true);
    const found = await locateMe();
    setLocating(false);
    if ('point' in found) setHere(found.point);
    else setNote(found.problem);
  };

  const filters: CourseFilters = {
    ...(days === 'weekend' ? { weekend: true } : {}),
    ...(here ? { lat: here.lat, lng: here.lng, radiusKm: NEAR_KM } : {}),
    ...(q ? { q } : {}),
    ...(city && !here ? { city } : {}),
    ...(where !== 'all' ? { online: where === 'online' } : {}),
    ...(category !== 'all' ? { category } : {}),
  };
  return (
    <>
      <DropdownRow>
        <FilterButton label={locating ? 'Finding you…' : 'Near me'} active={!!here} onPress={toggleNear} icon="navigate-outline" />
        <Dropdown title="Class days" options={DAY_CHIPS} value={days} onChange={setDays} />
        <Dropdown title="In person or online" options={WHERE_CHIPS} value={where} onChange={setWhere} />
        <Dropdown title="Subject" options={CATEGORY_CHIPS} value={category} onChange={setCategory} />
      </DropdownRow>
      {note ? <Text style={styles.note}>{note}</Text> : null}
      <Cards
        key={JSON.stringify(filters)}
        filters={filters}
        onClear={() => {
          setWhere('all');
          setCategory('all');
          setDays('any');
          setHere(null);
          onClear();
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  note: { ...Typography.caption, color: Brand.warning, paddingHorizontal: Spacing.three },
  list: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.five, gap: Spacing.three, flexGrow: 1 },
  skeletons: { paddingHorizontal: Spacing.three, gap: Spacing.four },
  skeletonCard: { gap: Spacing.two },
  footer: { paddingVertical: Spacing.three },
});
