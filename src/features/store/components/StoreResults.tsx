import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Dropdown, DropdownRow } from '@/components/ui/Dropdown';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { noMatches } from '@/features/discover/lib/no-matches';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePlaceCity } from '@/stores/place-store';
import { usePaginated } from '@/hooks/use-paginated';
import { Feedback } from '@/lib/haptics';
import { storeApi } from '@/services/store-service';
import type { Diet, StoreModule, StoresQuery } from '@/types/store';
import { useGroceryCategories } from '../hooks/use-store-rules';
import { DIET_CHIPS } from '../lib/about';
import { cartCount } from '../lib/cart';
import { GROCERY_TYPES } from '../lib/grocery';
import { STORE_PATHS, STORE_WORDS } from '../lib/module';
import { PRICE_RANGES, priceRange, STORE_TYPES, storeTypeLabel } from '../lib/store';
import { useCart } from '../stores/cart-store';
import { ProductGrid } from './ProductGrid';
import { StoreCardView } from './StoreCardView';


const KIND_CHIPS: Record<StoreModule, { key: string; label: string }[]> = {
  shop: [{ key: 'all', label: 'All shops' }, ...STORE_TYPES.map((t) => ({ key: t, label: storeTypeLabel(t) }))],
  grocery: [{ key: 'all', label: 'All stores' }, ...GROCERY_TYPES.map((t) => ({ key: t, label: storeTypeLabel(t, 'grocery') }))],
};

const VIEWS = [
  { key: 'products', label: 'Products' },
  { key: 'shops', label: 'Shops' },
] as const;
const CATEGORY_CHIPS = [{ key: 'all', label: 'All categories' }, ...KIND_CHIPS.shop.slice(1)];
const PRICE_CHIPS = [{ key: 'all', label: 'Any price' }, ...Object.entries(PRICE_RANGES).map(([key, r]) => ({ key, label: r.label }))];
const STOCK_CHIPS = [
  { key: 'all', label: 'All products' },
  { key: 'in', label: 'In stock only' },
];

const EMPTY: Record<StoreModule, { title: string; message: string }> = {
  shop: { title: 'No local shops yet', message: 'Shops near you that deliver or let you pick up show up here as soon as they open.' },
  grocery: { title: 'No grocery stores yet', message: 'Stores near you that deliver in slots or let you pick up show up here as soon as they open.' },
};

function Cards({ module, query, onClear }: { module: StoreModule; query: StoresQuery; onClear: () => void }) {
  const router = useRouter();
  const token = useAuthToken();
  const list = usePaginated((cursor) => storeApi(module).list(token, query, cursor));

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
  if (list.error && !list.items.length) {
    return <EmptyState icon="cloud-offline-outline" title={`Could not load ${STORE_WORDS[module].places}`} message="Check your connection and try again." actionLabel="Try again" onAction={list.retry} />;
  }
  return (
    <FlatList
      data={list.items}
      keyExtractor={(s) => s.id}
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
          icon={STORE_WORDS[module].icon}
          {...noMatches(Boolean(query.q || query.type), query.city, { match: `No ${STORE_WORDS[module].places} match`, hint: 'Try another kind or name.', none: EMPTY[module].title, later: EMPTY[module].message }, onClear)}
        />
      }
      ListFooterComponent={list.loadingMore ? <ActivityIndicator color={Brand.primarySoft} style={styles.footer} /> : null}
      renderItem={({ item }) => <StoreCardView store={item} module={module} onPress={() => router.push({ pathname: STORE_PATHS[module].store, params: { id: item.id } })} />}
    />
  );
}

/** A square button beside the city box on a Discover results list. */
export function BarButton({ icon, label, spoken, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; spoken: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spoken}
      onPress={() => {
        Feedback.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.barButton, pressed && styles.pressed]}
    >
      <Ionicons name={icon} size={18} color={Brand.text} />
      <Text style={styles.barText}>{label}</Text>
    </Pressable>
  );
}

/**
 * Local shops or grocery stores for Discover: kind chips, city, the cart and your orders. Local shops open on Shopping, every
 * shop's products in one place. The search box matches store names;
 * for groceries, picking an aisle shows its products across stores instead.
 */
export function StoreResults({ q, onClear, module = 'shop' }: { q: string; onClear: () => void; module?: StoreModule }) {
  const router = useRouter();
  const { cart } = useCart(module);
  const categories = useGroceryCategories(module === 'grocery');
  const [kind, setKind] = useState('all');
  const [aisle, setAisle] = useState('all');
  const [diet, setDiet] = useState<Diet | 'all'>('all');
  const [view, setView] = useState<'products' | 'shops'>('products');
  const [price, setPrice] = useState('all');
  const [stock, setStock] = useState('all');
  const city = usePlaceCity();
  const shopping = module === 'shop' && view === 'products';

  const where = { ...(q ? { q } : {}), ...(city.length >= 2 ? { city } : {}) };
  const query: StoresQuery = { ...where, ...(kind !== 'all' ? { type: kind } : {}) };
  const count = cartCount(cart);
  const aisles = [{ key: 'all', label: 'Every aisle' }, ...(categories ?? [])];

  return (
    <>
      <DropdownRow>
        {module === 'shop' ? <Dropdown title="Show" options={VIEWS} value={view} onChange={setView} /> : null}
        <Dropdown
          title={shopping ? 'Category' : module === 'shop' ? 'Kind of shop' : 'Kind of store'}
          options={shopping ? CATEGORY_CHIPS : KIND_CHIPS[module]}
          value={kind}
          onChange={setKind}
        />
        {shopping ? <Dropdown title="Price" options={PRICE_CHIPS} value={price} onChange={setPrice} /> : null}
        {shopping ? <Dropdown title="Stock" options={STOCK_CHIPS} value={stock} onChange={setStock} /> : null}
        {module === 'grocery' && categories?.length ? <Dropdown title="Aisle" icon="basket-outline" options={aisles} value={aisle} onChange={setAisle} /> : null}
        {module === 'grocery' && aisle !== 'all' ? <Dropdown title="Veg or non-veg" options={DIET_CHIPS} value={diet} onChange={setDiet} /> : null}
      </DropdownRow>
      <View style={styles.bar}>
        <BarButton icon="cart-outline" label={count ? String(count) : 'Cart'} spoken={count ? `Cart, ${count} item${count === 1 ? '' : 's'}` : 'Cart, empty'} onPress={() => router.push(STORE_PATHS[module].cart)} />
        <BarButton
          icon="receipt-outline"
          label="Orders"
          spoken={module === 'shop' ? 'Your shop orders' : 'Your grocery orders'}
          onPress={() => router.push({ pathname: '/(customer)/orders', params: { tab: STORE_WORDS[module].ordersTab } })}
        />
      </View>
      {shopping ? (
        <ScrollView contentContainerStyle={styles.grid} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
          <ProductGrid
            key={JSON.stringify([query, price, stock])}
            module="shop"
            query={{ ...query, ...priceRange(price), ...(stock === 'in' ? { inStock: true } : {}) }}
            searching={!!q || !!city || kind !== 'all' || price !== 'all' || stock !== 'all'}
            across
          />
        </ScrollView>
      ) : module === 'grocery' && aisle !== 'all' ? (
        <ScrollView contentContainerStyle={styles.grid} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
          <ProductGrid key={JSON.stringify([where, aisle, diet])} module={module} query={{ ...where, category: aisle, inStock: true, ...(diet !== 'all' ? { diet } : {}) }} searching={!!q || !!city} across />
        </ScrollView>
      ) : (
        <Cards
          key={JSON.stringify(query)}
          module={module}
          query={query}
          onClear={() => {
            setKind('all');
            onClear();
          }}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, paddingHorizontal: Spacing.three },
  barButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    minHeight: 48,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Brand.border,
    backgroundColor: Brand.surface,
  },
  barText: { ...Typography.bodyStrong, fontSize: 14, color: Brand.text },
  pressed: { opacity: 0.8 },
  list: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.five, gap: Spacing.three, flexGrow: 1 },
  grid: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.five, gap: Spacing.three },
  skeletons: { paddingHorizontal: Spacing.three, gap: Spacing.four },
  skeletonCard: { gap: Spacing.two },
  footer: { paddingVertical: Spacing.three },
});
