import { useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SegmentedTabs } from '@/components/ui/SegmentedTabs';
import { Skeleton } from '@/components/ui/Skeleton';
import { Brand, Spacing } from '@/constants/theme';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePaginated } from '@/hooks/use-paginated';
import { timeAgo } from '@/lib/time';
import { AdminService } from '@/services/admin-service';
import { DeliveryPanel } from '../components/DeliveryPanel';
import { Card, Row, consoleStyles, errorText } from '../components/parts';
import { DELIVERY_TABS, NO_DELIVERIES, deliveryLine, orderStatusText, tripStatusText, type DeliveryTab } from '../lib/deliveries';

const TABS = DELIVERY_TABS.map((t) => ({ key: t.value, label: t.label }));

function Deliveries({ status }: { status: DeliveryTab }) {
  const token = useAuthToken();
  const list = usePaginated(() => AdminService.deliveries(token, status));
  const [open, setOpen] = useState<string | null>(null);

  if (list.loading) {
    return (
      <View style={consoleStyles.skeletons}>
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} height={68} radius={14} />
        ))}
      </View>
    );
  }
  if (list.error && list.items.length === 0) {
    return <EmptyState icon="cloud-offline-outline" title="Could not load deliveries" message={errorText(list.error)} actionLabel="Try again" onAction={list.retry} />;
  }

  return (
    <FlatList
      data={list.items}
      keyExtractor={(d) => d.id}
      contentContainerStyle={consoleStyles.list}
      refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={Brand.primarySoft} />}
      ListEmptyComponent={<EmptyState icon="bicycle-outline" title={NO_DELIVERIES[status]} />}
      renderItem={({ item: d }) => {
        const expanded = open === d.id;
        return (
          <Card>
            <Row
              name={d.business.name}
              title={`#${d.orderNo} · ${d.item}`}
              subtitle={`${deliveryLine(d)}\nTrip: ${tripStatusText(d.trip)} · ${timeAgo(d.since)}`}
              right={<Badge label={orderStatusText(d.orderStatus)} tone="neutral" />}
              onPress={() => setOpen(expanded ? null : d.id)}
            />
            {expanded ? (
              <DeliveryPanel
                kind={d.kind}
                id={d.id}
                onChanged={(after) =>
                  list.setItems((items) => items.map((x) => (x.id === after.id ? { ...x, trip: after.trip, orderStatus: after.orderStatus, since: after.since } : x)))
                }
              />
            ) : null}
          </Card>
        );
      }}
    />
  );
}

/** Print, shop and grocery orders to deliver: those whose trip was cancelled, those nobody was sent for, and those on the way. */
export function DeliveriesScreen() {
  const router = useRouter();
  const [tab, setTab] = useState<DeliveryTab>('stopped');
  return (
    <SafeAreaView style={styles.container}>
      <View style={consoleStyles.pad}>
        <ScreenHeader title="Deliveries" onBack={() => router.back()} />
      </View>
      <View style={styles.controls}>
        <SegmentedTabs options={TABS} value={tab} onChange={setTab} />
      </View>
      <Deliveries key={tab} status={tab} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Brand.bg },
  controls: { gap: Spacing.two, paddingHorizontal: Spacing.three, paddingBottom: Spacing.two },
});
