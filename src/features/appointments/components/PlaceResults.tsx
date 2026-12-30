import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Dropdown } from '@/components/ui/Dropdown';
import { EmptyState } from '@/components/ui/EmptyState';
import { InputField } from '@/components/ui/InputField';
import { Skeleton } from '@/components/ui/Skeleton';
import { Brand, Fonts, Radius, Spacing, Typography } from '@/constants/theme';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePaginated } from '@/hooks/use-paginated';
import { Feedback } from '@/lib/haptics';
import { appointmentsOf } from '@/services/appointment-service';
import type { PlaceFilters } from '@/types/appointments';
import { kindFilter, PLACE_KINDS, type PlaceKind } from '../lib/appointments';
import { PlaceCardView } from './PlaceCardView';

/** Waits this long after the last keystroke before filtering by city. */
const CITY_DELAY_MS = 350;
/** Women or men also finds unisex salons. */
const FOR = [
  { key: 'all', label: 'Everyone' },
  { key: 'women', label: 'Women' },
  { key: 'men', label: 'Men' },
] as const;

function Cards({ kind, filters }: { kind: PlaceKind; filters: PlaceFilters }) {
  const router = useRouter();
  const token = useAuthToken();
  const { module, places, icon, noneYet } = PLACE_KINDS[kind];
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
    return <EmptyState icon="cloud-offline-outline" title={`Could not load ${places}`} message="Check your connection and try again." actionLabel="Try again" onAction={list.retry} />;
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
          icon={icon}
          title={searching ? `No ${places} match` : `No ${places} yet`}
          message={searching ? 'Try another category, city or name.' : noneYet}
        />
      }
      ListFooterComponent={list.loadingMore ? <ActivityIndicator color={Brand.primarySoft} style={styles.footer} /> : null}
      renderItem={({ item }) => <PlaceCardView place={item} onPress={() => router.push({ pathname: '/(customer)/appointments/[module]/[id]', params: { module, id: item.id } })} />}
    />
  );
}

/**
 * Salons, clinics or hospitals taking bookings, for Discover, with a button for each: by what they do and by city, salons also
 * by who they serve; the search box matches names. The city stays when the kind changes.
 */
export function PlaceResults({
  kind,
  kinds,
  onKind,
  q,
}: {
  kind: PlaceKind;
  /** The ones open to this person, in the order shown. */
  kinds: readonly PlaceKind[];
  onKind: (kind: PlaceKind) => void;
  q: string;
}) {
  const { module, label } = PLACE_KINDS[kind];
  const token = useAuthToken();
  const categories = useAsyncResource(() => appointmentsOf(module).categories(token), `${module}-categories`);
  const [category, setCategory] = useState('all');
  const [audience, setAudience] = useState<(typeof FOR)[number]['key']>('all');
  const [cityText, setCityText] = useState('');
  const [city, setCity] = useState('');

  const [seen, setSeen] = useState(kind);
  if (seen !== kind) {
    setSeen(kind);
    setCategory('all');
    setAudience('all');
  }

  useEffect(() => {
    const t = setTimeout(() => setCity(cityText.trim()), CITY_DELAY_MS);
    return () => clearTimeout(t);
  }, [cityText]);

  const services = [{ key: 'all', label: module === 'salon' ? 'All services' : 'All specialities' }, ...(categories.data ?? []).map((c) => ({ key: c.key, label: c.name }))];
  const filters: PlaceFilters = {
    ...kindFilter(kind),
    ...(q ? { q } : {}),
    ...(category !== 'all' ? { category } : {}),
    ...(module === 'salon' && audience !== 'all' ? { audience } : {}),
    ...(city ? { city } : {}),
  };
  return (
    <>
      <View style={styles.kinds} accessibilityRole="tablist" accessibilityLabel="Appointments">
        {kinds.map((k) => {
          const on = k === kind;
          return (
            <Pressable
              key={k}
              accessibilityRole="tab"
              accessibilityLabel={PLACE_KINDS[k].label}
              accessibilityState={{ selected: on }}
              onPress={() => {
                Feedback.tap();
                onKind(k);
              }}
              style={({ pressed }) => [styles.kind, on && styles.kindOn, pressed && styles.pressed]}
            >
              <Ionicons name={PLACE_KINDS[k].icon} size={22} color={on ? Brand.text : Brand.textMuted} />
              <Text style={[styles.kindLabel, on && styles.kindLabelOn]} numberOfLines={2}>
                {PLACE_KINDS[k].label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.heading} accessibilityRole="header">
        {label}
      </Text>
      <View style={styles.bar}>
        <View style={styles.city}>
          <InputField value={cityText} onChangeText={setCityText} placeholder="Any city" autoCorrect={false} accessibilityLabel="City" />
        </View>
        <Dropdown title={module === 'salon' ? 'Service' : 'Speciality'} options={services} value={category} onChange={setCategory} />
        {module === 'salon' ? <Dropdown title="For" options={FOR} value={audience} onChange={setAudience} /> : null}
      </View>
      <Cards key={`${kind}|${q}|${category}|${audience}|${city}`} kind={kind} filters={filters} />
    </>
  );
}

const styles = StyleSheet.create({
  kinds: { flexDirection: 'row', gap: Spacing.two, paddingHorizontal: Spacing.three },
  kind: {
    flex: 1,
    alignItems: 'center',
    gap: Spacing.one,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.one,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Brand.border,
    backgroundColor: Brand.surface,
  },
  kindOn: { borderColor: Brand.primary, backgroundColor: Brand.surfaceAlt },
  kindLabel: { fontFamily: Fonts.semibold, fontSize: 13, color: Brand.textMuted, textAlign: 'center' },
  kindLabelOn: { color: Brand.text },
  pressed: { opacity: 0.7 },
  heading: { ...Typography.bodyStrong, fontSize: 17, color: Brand.text, paddingHorizontal: Spacing.three },
  bar: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, paddingHorizontal: Spacing.three },
  city: { flex: 1 },
  list: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.five, gap: Spacing.three, flexGrow: 1 },
  skeletons: { paddingHorizontal: Spacing.three, gap: Spacing.four },
  skeletonCard: { gap: Spacing.two },
  footer: { paddingVertical: Spacing.three },
});
