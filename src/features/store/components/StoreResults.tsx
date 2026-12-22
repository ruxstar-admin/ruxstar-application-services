import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Dropdown, DropdownRow } from '@/components/ui/Dropdown';
import { EmptyState } from '@/components/ui/EmptyState';
import { InputField } from '@/components/ui/InputField';
import { Skeleton } from '@/components/ui/Skeleton';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePaginated } from '@/hooks/use-paginated';
import { Feedback } from '@/lib/haptics';
import { storeApi } from '@/services/store-service';
import type { StoreModule, StoresQuery } from '@/types/store';
import { useGroceryCategories } from '../hooks/use-store-rules';
import { cartCount } from '../lib/cart';
import { GROCERY_TYPES } from '../lib/grocery';
import { STORE_PATHS, STORE_WORDS } from '../lib/module';
import { STORE_TYPES, storeTypeLabel } from '../lib/store';
import { useCart } from '../stores/cart-store';
import { ProductGrid } from './ProductGrid';
import { StoreCardView } from './StoreCardView';

/** Waits this long after the last keystroke before filtering by city. */
const CITY_DELAY_MS = 350;

const KIND_CHIPS: Record<StoreModule, { key: string; label: string }[]> = {
  shop: [{ key: 'all', label: 'All shops' }, ...STORE_TYPES.map((t) => ({ key: t, label: storeTypeLabel(t) }))],
  grocery: [{ key: 'all', label: 'All stores' }, ...GROCERY_TYPES.map((t) => ({ key: t, label: storeTypeLabel(t, 'grocery') }))],
};

const EMPTY: Record<StoreModule, { title: string; message: string }> = {
  shop: { title: 'No local shops yet', message: 'Shops near you that deliver or let you pick up show up here as soon as they open.' },
  grocery: { title: 'No grocery stores yet', message: 'Stores near you that deliver in slots or let you pick up show up here as soon as they open.' },
};

function Cards({ module, query, filtered }: { module: StoreModule; query: StoresQuery; filtered: boolean }) {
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
          title={filtered ? `No ${STORE_WORDS[module].places} match` : EMPTY[module].title}
          message={filtered ? 'Try another city, kind or name.' : EMPTY[module].message}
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
 * Local shops or grocery stores for Discover: kind chips, city, the cart and your orders. The search box matches store names;
 * for groceries, picking an aisle shows its products across stores instead.
 */
export function StoreResults({ q, module = 'shop' }: { q: string; module?: StoreModule }) {
  const router = useRouter();
  const { cart } = useCart(module);
  const categories = useGroceryCategories(module === 'grocery');
  const [kind, setKind] = useState('all');
  const [aisle, setAisle] = useState('all');
  const [cityText, setCityText] = useState('');
  const [city, setCity] = useState('');

  useEffect(() => {
    const t = setTimeout(() => setCity(cityText.trim()), CITY_DELAY_MS);
    return () => clearTimeout(t);
  }, [cityText]);

  const where = { ...(q ? { q } : {}), ...(city.length >= 2 ? { city } : {}) };
  const query: StoresQuery = { ...where, ...(kind !== 'all' ? { type: kind } : {}) };
  const count = cartCount(cart);
  const aisles = [{ key: 'all', label: 'Every aisle' }, ...(categories ?? [])];

  return (
    <>
      <DropdownRow>
        <Dropdown title={module === 'shop' ? 'Kind of shop' : 'Kind of store'} options={KIND_CHIPS[module]} value={kind} onChange={setKind} />
        {module === 'grocery' && categories?.length ? <Dropdown title="Aisle" icon="basket-outline" options={aisles} value={aisle} onChange={setAisle} /> : null}
      </DropdownRow>
      <View style={styles.bar}>
        <View style={styles.city}>
          <InputField value={cityText} onChangeText={setCityText} placeholder="Any city" autoCorrect={false} accessibilityLabel="City" />
        </View>
        <BarButton icon="cart-outline" label={count ? String(count) : 'Cart'} spoken={count ? `Cart, ${count} item${count === 1 ? '' : 's'}` : 'Cart, empty'} onPress={() => router.push(STORE_PATHS[module].cart)} />
        <BarButton
          icon="receipt-outline"
          label="Orders"
          spoken={module === 'shop' ? 'Your shop orders' : 'Your grocery orders'}
          onPress={() => router.push({ pathname: '/(customer)/orders', params: { tab: STORE_WORDS[module].ordersTab } })}
        />
      </View>
      {module === 'grocery' && aisle !== 'all' ? (
        <ScrollView contentContainerStyle={styles.grid} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
          <ProductGrid key={JSON.stringify([where, aisle])} module={module} query={{ ...where, category: aisle, inStock: true }} searching={!!q || !!city} across />
        </ScrollView>
      ) : (
        <Cards key={JSON.stringify(query)} module={module} query={query} filtered={Object.keys(query).length > 0} />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, paddingHorizontal: Spacing.three },
  city: { flex: 1 },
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
