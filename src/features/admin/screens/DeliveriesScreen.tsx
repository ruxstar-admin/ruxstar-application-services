import { useEffect, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Badge } from '@/components/ui/Badge';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { EmptyState } from '@/components/ui/EmptyState';
import { InputField } from '@/components/ui/InputField';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SegmentedTabs } from '@/components/ui/SegmentedTabs';
import { Skeleton } from '@/components/ui/Skeleton';
import { Brand, Spacing } from '@/constants/theme';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePaginated } from '@/hooks/use-paginated';
import { timeAgo } from '@/lib/time';
import { AdminService } from '@/services/admin-service';
import type { DeliveryKind } from '@/types/admin';
import { DeliveryPanel } from '../components/DeliveryPanel';
import { Card, Row, consoleStyles, errorText } from '../components/parts';
import { CHARGES_TAB, DELIVERY_TABS, KIND_LABEL, LATE_TEXT, NO_CHARGES, NO_DELIVERIES, chargeLine, chargeText, deliveryLine, orderStatusText, wayText, type DeliveryTab } from '../lib/deliveries';

const TABS = [...DELIVERY_TABS, CHARGES_TAB].map((t) => ({ key: t.value, label: t.label }));
const KINDS: { key: DeliveryKind | 'all'; label: string }[] = [{ key: 'all', label: 'Every kind' }, ...(Object.keys(KIND_LABEL) as DeliveryKind[]).map((k) => ({ key: k, label: KIND_LABEL[k] }))];
const SEARCH_DELAY_MS = 300;

function Deliveries({ status, kind, q }: { status: DeliveryTab; kind: DeliveryKind | 'all'; q: string }) {
  const token = useAuthToken();
  const list = usePaginated(() => AdminService.deliveries(token, { status, ...(kind === 'all' ? {} : { kind }), ...(q ? { q } : {}) }));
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
      ListEmptyComponent={<EmptyState icon="bicycle-outline" title={q || kind !== 'all' ? 'Nothing matches. Try another search.' : NO_DELIVERIES[status]} />}
      renderItem={({ item: d }) => {
        const expanded = open === d.id;
        return (
          <Card>
            <Row
              name={d.business.name}
              title={`#${d.orderNo} · ${d.item}`}
              subtitle={`${deliveryLine(d)}\n${[`Trip: ${wayText(d)}`, d.handler && `With ${d.handler.name}`, timeAgo(d.since)].filter(Boolean).join(' · ')}`}
              lines={4}
              right={<Badge label={d.late ? LATE_TEXT : d.courier?.failed ? 'Delivery failed' : orderStatusText(d.orderStatus)} tone={d.late || d.courier?.failed ? 'error' : 'neutral'} />}
              onPress={() => setOpen(expanded ? null : d.id)}
            />
            {expanded ? (
              <DeliveryPanel
                kind={d.kind}
                id={d.id}
                onChanged={(after) =>
                  list.setItems((items) => items.map((x) => (x.id === after.id ? { ...x, trip: after.trip, orderStatus: after.orderStatus, since: after.since, late: after.late, courier: after.courier, handler: after.handler } : x)))
                }
              />
            ) : null}
          </Card>
        );
      }}
    />
  );
}

/** Courier charges that differ from what the shop paid. A report only. */
function Charges() {
  const token = useAuthToken();
  const list = usePaginated(() => AdminService.courierCharges(token));
  if (list.loading) {
    return (
      <View style={consoleStyles.skeletons}>
        <Skeleton height={68} radius={14} />
      </View>
    );
  }
  if (list.error && list.items.length === 0) {
    return <EmptyState icon="cloud-offline-outline" title="Could not load courier charges" message={errorText(list.error)} actionLabel="Try again" onAction={list.retry} />;
  }
  return (
    <FlatList
      data={list.items}
      keyExtractor={(c) => c.id}
      contentContainerStyle={consoleStyles.list}
      refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={Brand.primarySoft} />}
      ListEmptyComponent={<EmptyState icon="receipt-outline" title={NO_CHARGES} />}
      renderItem={({ item: c }) => (
        <Card>
          <Row name={c.business} title={`#${c.orderNo} · ${KIND_LABEL[c.kind]}`} subtitle={`${chargeLine(c)}\n${chargeText(c)} ${timeAgo(c.at)}`} lines={5} />
        </Card>
      )}
    />
  );
}

/** Print, shop and grocery orders to deliver: not accepted yet, nobody sent, trip cancelled, and on the way. */
export function DeliveriesScreen() {
  const router = useRouter();
  const [tab, setTab] = useState<DeliveryTab | typeof CHARGES_TAB.value>('stopped');
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<DeliveryKind | 'all'>('all');

  useEffect(() => {
    const t = setTimeout(() => setQ(text.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(t);
  }, [text]);

  return (
    <SafeAreaView style={styles.container}>
      <View style={consoleStyles.pad}>
        <ScreenHeader title="Deliveries" onBack={() => router.back()} />
      </View>
      <View style={styles.controls}>
        {tab === 'charges' ? null : <InputField value={text} onChangeText={setText} placeholder="Shop, city or order number" autoCorrect={false} returnKeyType="search" maxLength={60} accessibilityLabel="Find an order" />}
        <SegmentedTabs options={TABS} value={tab} onChange={setTab} />
        {tab === 'charges' ? null : <ChoiceChips options={KINDS} value={kind} onChange={setKind} secondary />}
      </View>
      {tab === 'charges' ? <Charges /> : <Deliveries key={`${tab}|${kind}|${q}`} status={tab} kind={kind} q={q} />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Brand.bg },
  controls: { gap: Spacing.two, paddingHorizontal: Spacing.three, paddingBottom: Spacing.two },
});
