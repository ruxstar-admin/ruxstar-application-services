import { useEffect, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { InputField } from '@/components/ui/InputField';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Skeleton } from '@/components/ui/Skeleton';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Spacing } from '@/constants/theme';
import { STORE_PATHS, STORE_WORDS } from '@/features/store/lib/module';
import { storeTypeLabel } from '@/features/store/lib/store';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePaginated } from '@/hooks/use-paginated';
import { consoleStoreApi } from '@/services/store-service';
import type { ConsoleStore, ConsoleStoresQuery, StoreModule } from '@/types/store';
import { useCan } from '../access';
import { Card, ListFooter, Row, consoleStyles, errorText } from '../components/parts';

/** Waits this long after the last keystroke before filtering. */
const SEARCH_DELAY_MS = 350;

const summary = (s: ConsoleStore, module: StoreModule) =>
  [
    storeTypeLabel(s.type, module),
    [s.area, s.city].filter(Boolean).join(', '),
    `${s.products} product${s.products === 1 ? '' : 's'}`,
    `${s.orders} order${s.orders === 1 ? '' : 's'}`,
  ].join(' · ');

/** What the console calls each module's stores. */
export const CONSOLE_STORES: Record<StoreModule, { title: string; one: string }> = {
  shop: { title: 'Local shops', one: 'Local shop' },
  grocery: { title: 'Grocery stores', one: 'Grocery store' },
};

export const storeBadge = (s: Pick<ConsoleStore, 'status' | 'suspended' | 'open'>) =>
  s.suspended
    ? ({ label: 'On hold', tone: 'error' } as const)
    : s.status === 'live'
      ? s.open
        ? ({ label: 'Open', tone: 'success' } as const)
        : ({ label: 'Closed', tone: 'neutral' } as const)
      : ({ label: 'Draft', tone: 'neutral' } as const);

function Results({ query, module }: { query: ConsoleStoresQuery; module: StoreModule }) {
  const router = useRouter();
  const token = useAuthToken();
  const words = STORE_WORDS[module];
  const list = usePaginated((cursor) => consoleStoreApi(module).stores(token, query, cursor));

  if (list.loading) {
    return (
      <View style={consoleStyles.skeletons}>
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} height={68} radius={14} />
        ))}
      </View>
    );
  }
  if (list.error && list.items.length === 0) {
    return <EmptyState icon="cloud-offline-outline" title={`Could not load ${words.place}s`} message={errorText(list.error)} actionLabel="Try again" onAction={list.retry} />;
  }
  return (
    <FlatList
      data={list.items}
      keyExtractor={(s) => s.id}
      contentContainerStyle={consoleStyles.list}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={Brand.primarySoft} />}
      onEndReached={list.loadMore}
      onEndReachedThreshold={0.5}
      ListEmptyComponent={
        <EmptyState
          icon={words.icon}
          title={`No ${words.place}s here`}
          message={query.city || query.q ? 'Try another city or name.' : `${CONSOLE_STORES[module].title} owners add show up here.`}
        />
      }
      ListFooterComponent={<ListFooter list={list} />}
      renderItem={({ item: s }) => (
        <Card>
          <Row
            name={s.name}
            avatarUrl={s.photoUrl}
            title={s.name}
            subtitle={summary(s, module)}
            right={<Badge {...storeBadge(s)} />}
            onPress={() => router.push({ pathname: STORE_PATHS[module].consoleStore, params: { id: s.id } })}
          />
        </Card>
      )}
    />
  );
}

/** Every local shop or grocery store, newest first, by city or name. */
export function StoresScreen({ module = 'shop' }: { module?: StoreModule }) {
  const router = useRouter();
  const canOrders = useCan('orders.view');
  const words = STORE_WORDS[module];
  const [cityText, setCityText] = useState('');
  const [nameText, setNameText] = useState('');
  const [query, setQuery] = useState<ConsoleStoresQuery>({});

  useEffect(() => {
    const t = setTimeout(() => setQuery({ ...(cityText.trim() ? { city: cityText.trim() } : {}), ...(nameText.trim() ? { q: nameText.trim() } : {}) }), SEARCH_DELAY_MS);
    return () => clearTimeout(t);
  }, [cityText, nameText]);

  return (
    <SafeAreaView style={styles.container}>
      <View style={consoleStyles.pad}>
        <ScreenHeader title={CONSOLE_STORES[module].title} onBack={() => router.back()} />
      </View>
      <View style={styles.controls}>
        <View style={styles.pair}>
          <View style={styles.flex}>
            <InputField
              value={nameText}
              onChangeText={setNameText}
              placeholder={`${words.Place} name`}
              autoCorrect={false}
              returnKeyType="search"
              maxLength={60}
              accessibilityLabel={`Search by ${words.place} name`}
            />
          </View>
          <View style={styles.flex}>
            <InputField value={cityText} onChangeText={setCityText} placeholder="City" autoCapitalize="words" autoCorrect={false} returnKeyType="search" maxLength={60} accessibilityLabel="Filter by city" />
          </View>
        </View>
        <View style={styles.links}>
          <TextLink label="Products" onPress={() => router.push(STORE_PATHS[module].consoleProducts)} />
          {canOrders ? <TextLink label={`${words.Place} orders`} onPress={() => router.push(STORE_PATHS[module].consoleOrders)} /> : null}
          <TextLink label="Banned categories" onPress={() => router.push('/(admin)/banned')} />
        </View>
      </View>
      <Results key={JSON.stringify(query)} query={query} module={module} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Brand.bg },
  controls: { gap: Spacing.two, paddingHorizontal: Spacing.three, paddingBottom: Spacing.two },
  pair: { flexDirection: 'row', gap: Spacing.two },
  flex: { flex: 1 },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.four },
});
