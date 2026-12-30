import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { EmptyState } from '@/components/ui/EmptyState';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { SegmentedTabs } from '@/components/ui/SegmentedTabs';
import { Skeleton } from '@/components/ui/Skeleton';
import { Spacing } from '@/constants/theme';
import { OrderRow } from '@/features/pod/components/OrderRow';
import { SHOP_STATUS_LABEL } from '@/features/pod/lib/order';
import { StoreOrderRow } from '@/features/store/components/StoreOrderRow';
import { STORE_PATHS } from '@/features/store/lib/module';
import { useBusinessChoice } from '@/features/vendor/hooks/use-business-choice';
import { DateRange } from '@/features/vendor/components/DateRange';
import type { Days } from '@/features/vendor/lib/days';
import { VendorTabScreen } from '@/features/vendor/components/VendorTabScreen';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePaginated } from '@/hooks/use-paginated';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { titleCase } from '@/features/vendor/lib/pod';
import { BusinessService } from '@/services/business-service';
import { ShopOrderService, type Sale } from '@/services/order-service';
import type { ShopOrderView } from '@/types/order';

const VIEWS = [
  { key: 'new', label: 'New' },
  { key: 'active', label: 'In progress' },
  { key: 'past', label: 'Past' },
] as const;
const ALL = 'all';
/** Businesses whose sales are orders; the rest take bookings. */
const SELLS: readonly string[] = ['pod', 'shop', 'grocery'];

const EMPTY: Record<ShopOrderView, { title: string; message: string }> = {
  new: { title: 'No new orders', message: 'Paid orders to your shops wait here for you to accept.' },
  active: { title: 'Nothing in progress', message: 'Orders you accepted stay here until they are delivered.' },
  past: { title: 'No past orders', message: 'Delivered, turned down and cancelled orders show here.' },
};

function SaleRow({ sale }: { sale: Sale }) {
  const router = useRouter();
  if (sale.kind !== 'print' && sale.store) {
    const { store, kind } = sale;
    return (
      <StoreOrderRow
        order={store}
        subtitle={`${store.business.name} · ${store.customer.name}`}
        amount={store.vendorShare}
        module={kind}
        onPress={() => router.push({ pathname: STORE_PATHS[kind].deskOrder, params: { id: store.id } })}
      />
    );
  }
  const order = sale.print;
  if (!order) return null;
  return (
    <OrderRow
      order={order}
      subtitle={`${order.shop.name} · ${order.method === 'pickup' ? 'Pickup' : titleCase(order.address.city)}`}
      amount={order.price.payout}
      statusLabel={SHOP_STATUS_LABEL}
      onPress={() => router.push({ pathname: '/(vendor)/sale/[id]', params: { id: order.id } })}
    />
  );
}

/** Paid orders to every shop the vendor runs, each marked with its shop: new ones to accept, ones being made, and past ones. */
export function VendorOrdersScreen() {
  const token = useAuthToken();
  const router = useRouter();
  // In the address, so the dashboard can open the list it counted.
  const params = useLocalSearchParams<{ view?: string }>();
  const view = VIEWS.find((v) => v.key === params.view)?.key ?? 'new';
  const [days, setDays] = useState<Days>({});
  const businesses = useAsyncResource(() => BusinessService.list(token));
  const [business, setBusiness] = useBusinessChoice(businesses.data);
  const booked = businesses.data?.find((b) => b.id === business && !SELLS.includes(b.module));
  const shops = (businesses.data ?? []).filter((b) => SELLS.includes(b.module));
  const list = usePaginated((cursor) => ShopOrderService.all(token, { view, business, ...days }, cursor));
  useRefetchOnFocus(list.refresh);

  const first = useRef(true);
  const { retry } = list;
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    retry();
  }, [view, business, days, retry]);

  const choices = shops.length > 1 || booked ? [{ key: ALL, label: 'All businesses' }, ...shops.map((b) => ({ key: b.id, label: b.name }))] : null;

  return (
    <VendorTabScreen title="Orders" onRefresh={list.refresh}>
      <SegmentedTabs options={VIEWS} value={view} onChange={(next) => router.setParams({ view: next })} />
      {choices ? (
        <View style={styles.chips}>
          <ChoiceChips options={choices} value={business ?? ALL} onChange={(id) => setBusiness(id === ALL ? undefined : id)} secondary />
        </View>
      ) : null}
      {booked ? null : <DateRange days={days} onChange={setDays} />}
      {booked ? (
        <EmptyState
          icon="calendar-outline"
          title={`${booked.name} takes bookings, not orders`}
          message="Open it to see its bookings, or pick a shop above."
          actionLabel={`Open ${booked.name}`}
          onAction={() => router.push({ pathname: '/(vendor)/businesses/[id]', params: { id: booked.id } })}
        />
      ) : list.loading ? (
        <View style={styles.skeletons}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} height={72} radius={18} />
          ))}
        </View>
      ) : list.error && !list.items.length ? (
        <EmptyState icon="cloud-offline-outline" title="Could not load orders" actionLabel="Try again" onAction={list.retry} />
      ) : !list.items.length ? (
        <EmptyState icon="receipt-outline" title={EMPTY[view].title} message={days.from || days.to ? 'Nothing was ordered on these dates. Change or clear them to see more.' : EMPTY[view].message} />
      ) : (
        <View>
          {list.items.map((sale) => (
            <SaleRow key={(sale.print ?? sale.store)!.id} sale={sale} />
          ))}
          {list.hasMore ? <PrimaryButton label="Show more" variant="outline" onPress={list.loadMore} loading={list.loadingMore} /> : null}
        </View>
      )}
    </VendorTabScreen>
  );
}

const styles = StyleSheet.create({
  skeletons: { gap: Spacing.three },
  chips: { marginHorizontal: -Spacing.three },
});
