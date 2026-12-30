import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Dropdown, DropdownRow } from '@/components/ui/Dropdown';
import { PlaceResults } from '@/features/appointments/components/PlaceResults';
import { PLACE_KINDS, placeKinds, type PlaceKind } from '@/features/appointments/lib/appointments';
import { CourseResults } from '@/features/coaching/components/CourseResults';
import { EventResults } from '@/features/events/components/EventResults';
import { GigResults } from '@/features/gigs/components/GigResults';
import { useGigsRules } from '@/features/gigs/hooks/use-gigs';
import { GymResults } from '@/features/gym/components/GymResults';
import { VenueResults } from '@/features/halls/components/VenueResults';
import { EmptyState } from '@/components/ui/EmptyState';
import { InputField } from '@/components/ui/InputField';
import { Skeleton } from '@/components/ui/Skeleton';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { AllBusinesses } from '../components/AllBusinesses';
import { CategoryGrid } from '../components/CategoryGrid';
import { PlacePicker } from '../components/PlacePicker';
import { noMatches } from '../lib/no-matches';
import { NearestShopCard } from '@/features/pod/components/NearestShopCard';
import { ShopCardView } from '@/features/pod/components/ShopCardView';
import { PropertyResults } from '@/features/stays/components/PropertyResults';
import { StoreResults } from '@/features/store/components/StoreResults';
import { GroundResults } from '@/features/turf/components/GroundResults';
import { useBusinessCatalog } from '@/features/vendor/hooks/use-business-catalog';
import { BUSINESS_MODULES, betaLabel, betaModules, isKnownModule } from '@/features/vendor/lib/business-modules';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePaginated } from '@/hooks/use-paginated';
import { Feedback } from '@/lib/haptics';
import { ShopService } from '@/services/shop-service';
import { usePlaceCity } from '@/stores/place-store';
import type { BusinessModule, PodProduct } from '@/types/business';
import type { ShopFilters } from '@/types/shop';

/** Waits this long after the last keystroke before searching. */
const SEARCH_DELAY_MS = 350;
/** Categories customers can already browse here; the rest show "coming soon". */
const OPEN_MODULES: BusinessModule[] = ['pod', 'events', 'coaching', 'turf', 'stays', 'shop', 'gigs', 'salon', 'clinic', 'halls', 'gym', 'grocery'];
const SEARCH_HINT: Partial<Record<Category, { placeholder: string; label: string }>> = {
  shop: { placeholder: 'Product or shop', label: 'Search products and shops' },
  gigs: { placeholder: 'Gig or freelancer', label: 'Search freelancers' },
  events: { placeholder: 'Event, organiser or city', label: 'Search events' },
  coaching: { placeholder: 'Course, subject or institute', label: 'Search courses' },
  turf: { placeholder: 'Ground or area', label: 'Search grounds' },
  stays: { placeholder: 'PG, hostel or owner name', label: 'Search PGs and hostels' },
  salon: { placeholder: 'Salon, spa or area', label: 'Search salons and spas' },
  clinic: { placeholder: 'Clinic or business', label: 'Search clinics' },
  halls: { placeholder: 'Venue or area', label: 'Search function halls' },
  gym: { placeholder: 'Gym or studio name', label: 'Search gyms' },
  grocery: { placeholder: 'Store or product', label: 'Search grocery stores' },
};
const HOSPITAL_HINT = { placeholder: 'Hospital or business', label: 'Search hospitals' };

type Filter = 'all' | PodProduct;
type Category = 'all' | BusinessModule;

function Results({ filters, onClear }: { filters: ShopFilters; onClear: () => void }) {
  const router = useRouter();
  const token = useAuthToken();
  const list = usePaginated((cursor) => ShopService.list(token, filters, cursor));

  if (list.loading) {
    return (
      <View style={styles.skeletons}>
        {[0, 1].map((i) => (
          <View key={i} style={styles.skeletonCard}>
            <Skeleton height={190} radius={18} />
            <Skeleton height={16} width="60%" />
            <Skeleton height={12} width="40%" />
          </View>
        ))}
      </View>
    );
  }
  if (list.error && list.items.length === 0) {
    return <EmptyState icon="cloud-offline-outline" title="Could not load shops" message="Check your connection and try again." actionLabel="Try again" onAction={list.retry} />;
  }

  return (
    <FlatList
      data={list.items}
      keyExtractor={(s) => s.id}
      contentContainerStyle={styles.list}
      ListHeaderComponent={<NearestShopCard key={filters.product ?? ''} product={filters.product ?? null} />}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={Brand.primarySoft} />}
      onEndReached={list.loadMore}
      onEndReachedThreshold={0.5}
      ListEmptyComponent={
        <EmptyState
          icon="print-outline"
          {...noMatches(Boolean(filters.q || filters.product), filters.city, { match: 'No shops match', hint: 'Try another product or name.', none: 'No print shops yet', later: 'Print shops on Ruxstar show up here as soon as they open.' }, onClear)}
        />
      }
      ListFooterComponent={list.loadingMore ? <ActivityIndicator color={Brand.primarySoft} style={styles.footer} /> : null}
      renderItem={({ item }) => <ShopCardView shop={item} onPress={() => router.push({ pathname: '/(customer)/pod/shop/[id]', params: { id: item.id } })} />}
    />
  );
}

/** One of your own lists. Words only: the icons belong to the categories below. */
function HeaderButton({ label, spoken, onPress }: { label: string; spoken: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spoken}
      onPress={() => {
        Feedback.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.headerItem, pressed && styles.pressed]}
    >
      <Text style={styles.headerLabel} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Businesses customers can order from: every kind at once, until they pick a type and then what it offers. */
export function DiscoverScreen() {
  const router = useRouter();
  const catalog = useBusinessCatalog();
  const gigs = useGigsRules();
  const params = useLocalSearchParams<{ category?: string }>();
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [category, setCategory] = useState<Category>('all');
  /** Within clinics: hospitals only. */
  const [hospitals, setHospitals] = useState(false);
  const [product, setProduct] = useState<Filter>('all');
  const city = usePlaceCity();
  /** Clears the search and what they print; the city stays. */
  const clearSearch = () => {
    setText('');
    setQ('');
    setProduct('all');
  };

  useEffect(() => {
    const t = setTimeout(() => setQ(text.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(t);
  }, [text]);

  const [linked, setLinked] = useState<string | undefined>(undefined);
  if (params.category !== linked) {
    setLinked(params.category);
    if (params.category && isKnownModule(params.category)) {
      setCategory(params.category);
      setHospitals(false);
    }
  }

  const categories = catalog.data?.categories ?? [];
  const beta = betaModules(categories);
  const categoryOptions: { key: Category; label: string }[] = [
    { key: 'all', label: 'All businesses' },
    ...categories.map((c) => ({ key: c.module, label: betaLabel(BUSINESS_MODULES[c.module].label, beta.has(c.module)) })),
  ];
  const browsable = categories.filter((c) => c.live && OPEN_MODULES.includes(c.module)).map((c) => c.module);
  const picked = categories.find((c) => c.module === category);
  const comingSoon = picked ? !picked.live || !OPEN_MODULES.includes(picked.module) : false;
  const printOpen = categories.some((c) => c.module === 'pod' && c.live) && category !== 'pod';
  const eventsOpen = categories.some((c) => c.module === 'events' && c.live);
  const coachingOpen = categories.some((c) => c.module === 'coaching' && c.live);
  const turfOpen = categories.some((c) => c.module === 'turf' && c.live);
  const staysOpen = categories.some((c) => c.module === 'stays' && c.live);
  const salonOpen = categories.some((c) => c.module === 'salon' && c.live);
  const clinicOpen = categories.some((c) => c.module === 'clinic' && c.live);
  const hallsOpen = categories.some((c) => c.module === 'halls' && c.live);
  const gymOpen = categories.some((c) => c.module === 'gym' && c.live);
  const placeKind: PlaceKind = category === 'salon' ? 'salon' : hospitals ? 'hospital' : 'clinic';
  const hint = (placeKind === 'hospital' && category === 'clinic' ? HOSPITAL_HINT : SEARCH_HINT[category]) ?? { placeholder: 'Search all businesses', label: 'Search businesses' };
  const productOptions: { key: Filter; label: string }[] = [
    { key: 'all', label: 'All print' },
    ...(catalog.data?.podProducts ?? []).map((p) => ({ key: p.id, label: p.label })),
  ];
  const filters: ShopFilters = { ...(city ? { city } : {}), ...(q ? { q } : {}), ...(category === 'pod' && product !== 'all' ? { product } : {}) };

  const pickCategory = (next: Category) => {
    setCategory(next);
    setHospitals(false);
    setProduct('all');
  };
  const pickPlaceKind = (next: PlaceKind) => {
    pickCategory(PLACE_KINDS[next].module);
    setHospitals(next === 'hospital');
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.headerScroll}
        contentContainerStyle={styles.header}
        accessibilityRole="toolbar"
      >
        <Text style={styles.headerTitle}>Yours</Text>
        {eventsOpen ? <HeaderButton label="Tickets" spoken="Your tickets" onPress={() => router.push('/(customer)/events/tickets')} /> : null}
        {coachingOpen ? <HeaderButton label="Classes" spoken="Your classes" onPress={() => router.push('/(customer)/coaching/classes')} /> : null}
        {turfOpen ? <HeaderButton label="Grounds" spoken="Your ground bookings" onPress={() => router.push('/(customer)/turf/bookings')} /> : null}
        {staysOpen ? <HeaderButton label="Stays" spoken="Your stays" onPress={() => router.push('/(customer)/stays/mine')} /> : null}
        {salonOpen ? (
          <HeaderButton
            label="Salon"
            spoken="Your salon appointments"
            onPress={() => router.push({ pathname: '/(customer)/appointments/[module]', params: { module: 'salon' } })}
          />
        ) : null}
        {clinicOpen ? (
          <HeaderButton
            label="Clinic"
            spoken="Your clinic appointments"
            onPress={() => router.push({ pathname: '/(customer)/appointments/[module]', params: { module: 'clinic' } })}
          />
        ) : null}
        {hallsOpen ? <HeaderButton label="Halls" spoken="Your hall bookings" onPress={() => router.push('/(customer)/halls')} /> : null}
        {gymOpen ? <HeaderButton label="Gym" spoken="Your gym memberships" onPress={() => router.push('/(customer)/gym')} /> : null}
        <HeaderButton label="Orders" spoken="Your orders" onPress={() => router.push('/(customer)/orders')} />
        <HeaderButton label="Payments" spoken="Your payments" onPress={() => router.push('/(customer)/payments')} />
      </ScrollView>
      <View style={styles.search}>
        <PlacePicker />
        <InputField
          value={text}
          onChangeText={setText}
          placeholder={hint.placeholder}
          autoCorrect={false}
          returnKeyType="search"
          accessibilityLabel={hint.label}
        />
      </View>
      <View style={styles.filters}>
        <DropdownRow>
          <Dropdown title="Type of business" icon="options-outline" options={categoryOptions} value={category} onChange={pickCategory} />
          {category === 'pod' && !comingSoon ? <Dropdown title="What they print" options={productOptions} value={product} onChange={setProduct} /> : null}
          {category !== 'all' ? (
            <View style={styles.clear}>
              <TextLink muted label="Clear" onPress={() => pickCategory('all')} />
            </View>
          ) : null}
        </DropdownRow>
      </View>
      {comingSoon && picked ? (
        <EmptyState
          icon={BUSINESS_MODULES[picked.module].icon}
          title={`${BUSINESS_MODULES[picked.module].label} coming soon`}
          message={`${picked.label} open on Ruxstar soon.${printOpen ? ' Print shops are open now.' : ''}`}
          actionLabel={printOpen ? 'See print shops' : undefined}
          onAction={printOpen ? () => pickCategory('pod') : undefined}
        />
      ) : category === 'events' ? (
        <EventResults q={q} onClear={clearSearch} />
      ) : category === 'coaching' ? (
        <CourseResults q={q} onClear={clearSearch} />
      ) : category === 'turf' ? (
        <GroundResults q={q} onClear={clearSearch} />
      ) : category === 'stays' ? (
        <PropertyResults q={q} onClear={clearSearch} />
      ) : category === 'shop' ? (
        <StoreResults key="shop" q={q} onClear={clearSearch} />
      ) : category === 'salon' || category === 'clinic' ? (
        <PlaceResults kind={placeKind} kinds={placeKinds(placeKind, (m) => (m === 'salon' ? salonOpen : clinicOpen))} onKind={pickPlaceKind} q={q} onClear={clearSearch} />
      ) : category === 'halls' ? (
        <VenueResults q={q} onClear={clearSearch} />
      ) : category === 'gym' ? (
        <GymResults q={q} onClear={clearSearch} />
      ) : category === 'grocery' ? (
        <StoreResults key="grocery" module="grocery" q={q} onClear={clearSearch} />
      ) : category === 'gigs' ? (
        gigs.data ? (
          <GigResults q={q} onClear={clearSearch} categories={gigs.data.categories} />
        ) : gigs.error ? (
          <EmptyState icon="cloud-offline-outline" title="Could not load freelancers" message="Check your connection and try again." actionLabel="Try again" onAction={gigs.reload} />
        ) : (
          <View style={styles.skeletons}>
            <Skeleton height={190} radius={18} />
          </View>
        )
      ) : category === 'pod' ? (
        <Results key={`${q}|${product}|${city}`} filters={filters} onClear={clearSearch} />
      ) : catalog.data ? (
        <AllBusinesses
          modules={browsable}
          beta={beta}
          q={q}
          onPick={pickCategory}
          onClear={clearSearch}
          header={<CategoryGrid modules={categories.filter((c) => c.live).map((c) => c.module)} beta={beta} onPick={pickCategory} />}
        />
      ) : catalog.error ? (
        <EmptyState icon="cloud-offline-outline" title="Could not load businesses" message="Check your connection and try again." actionLabel="Try again" onAction={catalog.reload} />
      ) : (
        <View style={styles.skeletons}>
          <Skeleton height={190} radius={18} />
          <Skeleton height={16} width="60%" />
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Brand.bg, gap: Spacing.three },
  headerScroll: { flexGrow: 0, flexShrink: 0 },
  header: { alignItems: 'center', gap: Spacing.two, paddingHorizontal: Spacing.three, paddingTop: Spacing.three },
  headerTitle: { ...Typography.caption, color: Brand.textMuted },
  headerItem: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Brand.border,
    backgroundColor: Brand.surface,
  },
  headerLabel: { ...Typography.caption, color: Brand.text },
  pressed: { opacity: 0.7 },
  search: { paddingHorizontal: Spacing.three, gap: Spacing.two },
  filters: { gap: Spacing.two },
  clear: { marginLeft: 'auto' },
  list: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.five, gap: Spacing.three, flexGrow: 1 },
  skeletons: { paddingHorizontal: Spacing.three, gap: Spacing.four },
  skeletonCard: { gap: Spacing.two },
  footer: { paddingVertical: Spacing.three },
});
