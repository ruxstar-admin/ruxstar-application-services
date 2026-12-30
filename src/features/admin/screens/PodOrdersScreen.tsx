import { useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { EmptyState } from '@/components/ui/EmptyState';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SegmentedTabs } from '@/components/ui/SegmentedTabs';
import { Skeleton } from '@/components/ui/Skeleton';
import { Brand, Spacing } from '@/constants/theme';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePaginated } from '@/hooks/use-paginated';
import { timeAgo } from '@/lib/time';
import { AdminService } from '@/services/admin-service';
import { Card, ListFooter, Row, consoleStyles, errorText } from '../components/parts';

const VIEWS = [
  { key: 'all', label: 'All' },
  { key: 'today', label: 'Today' },
  { key: 'week', label: 'This week' },
  { key: 'open', label: 'Under way' },
] as const;
type When = (typeof VIEWS)[number]['key'];

function Results({ when }: { when: When }) {
  const token = useAuthToken();
  const list = usePaginated((cursor) => AdminService.podOrders(token, when === 'all' ? undefined : when, cursor));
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
    return <EmptyState icon="cloud-offline-outline" title="Could not load print orders" message={errorText(list.error)} actionLabel="Try again" onAction={list.retry} />;
  }
  return (
    <FlatList
      data={list.items}
      keyExtractor={(o) => o.id}
      contentContainerStyle={consoleStyles.list}
      refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={Brand.primarySoft} />}
      onEndReached={list.loadMore}
      onEndReachedThreshold={0.5}
      ListEmptyComponent={<EmptyState icon="print-outline" title="No print orders here" />}
      ListFooterComponent={<ListFooter list={list} />}
      renderItem={({ item }) => (
        <Card>
          <Row name={`#${item.orderNo}`} title={`#${item.orderNo}`} subtitle={`${item.status.replaceAll('_', ' ')} · ${timeAgo(item.createdAt)}`} />
        </Card>
      )}
    />
  );
}

/** Print orders behind the dashboard counts. Read only. */
export function PodOrdersScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ when?: string }>();
  const [when, setWhen] = useState<When>(params.when === 'today' || params.when === 'week' || params.when === 'open' ? params.when : 'all');

  return (
    <SafeAreaView style={styles.container}>
      <View style={consoleStyles.pad}>
        <ScreenHeader title="Print orders" onBack={() => router.back()} />
      </View>
      <View style={styles.controls}>
        <SegmentedTabs options={VIEWS} value={when} onChange={setWhen} />
      </View>
      <Results key={when} when={when} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Brand.bg },
  controls: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.two },
});
