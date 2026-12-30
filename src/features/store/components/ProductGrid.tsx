import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { Skeleton } from '@/components/ui/Skeleton';
import { Spacing } from '@/constants/theme';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePaginated } from '@/hooks/use-paginated';
import { storeApi } from '@/services/store-service';
import type { ProductsQuery, StoreModule } from '@/types/store';
import { STORE_PATHS, STORE_WORDS } from '../lib/module';
import { ProductTile } from './ProductTile';

const COLUMNS = 2;

interface ProductGridProps {
  module: StoreModule;
  query: ProductsQuery;
  searching: boolean;
  /** Products from many stores: each tile names its store. */
  across?: boolean;
}

/** A store's products, two to a row, 20 at a time with "Show more products". Remount with a `key` when the query changes. */
export function ProductGrid({ module, query, searching, across }: ProductGridProps) {
  const router = useRouter();
  const token = useAuthToken();
  const { width } = useWindowDimensions();
  const tile = Math.floor((width - Spacing.three * 2 - Spacing.two * (COLUMNS - 1)) / COLUMNS);
  const list = usePaginated((cursor) => storeApi(module).products(token, query, cursor));

  if (list.loading) {
    return (
      <View style={styles.grid}>
        {[0, 1, 2, 3].map((i) => (
          <View key={i} style={{ width: tile, gap: Spacing.one }}>
            <Skeleton height={tile} radius={16} />
            <Skeleton height={14} width="70%" />
          </View>
        ))}
      </View>
    );
  }
  if (list.error && !list.items.length) return <ErrorBanner message="Could not load the products." onRetry={list.retry} />;
  if (!list.items.length) {
    return (
      <EmptyState
        icon={STORE_WORDS[module].icon}
        title={searching || query.category || query.diet ? 'Nothing matches' : 'No products yet'}
        message={
          searching
            ? across && module === 'shop'
              ? 'Try another category, price or word.'
              : 'Try another word.'
            : query.diet
              ? 'Nothing here is marked that way. Try Any food.'
            : query.category
              ? 'Nothing in this aisle right now. Try another.'
              : across
                ? 'Products from every shop on Ruxstar show up here as soon as they go on sale.'
              : `This ${STORE_WORDS[module].place} hasn’t put anything on sale yet. Check back soon.`
        }
      />
    );
  }
  return (
    <>
      <View style={styles.grid}>
        {list.items.map((p) => (
          <ProductTile
            key={p.id}
            product={p}
            width={tile}
            store={across ? p.business.name : undefined}
            onPress={() => router.push({ pathname: STORE_PATHS[module].product, params: { id: p.id } })}
          />
        ))}
      </View>
      {list.moreFailed ? <ErrorBanner message="Could not load more products." onRetry={list.loadMore} /> : null}
      {list.hasMore && !list.moreFailed ? <PrimaryButton label="Show more products" variant="outline" onPress={list.loadMore} loading={list.loadingMore} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
});
