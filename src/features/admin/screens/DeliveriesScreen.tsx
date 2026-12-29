import { useEffect, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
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
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePaginated } from '@/hooks/use-paginated';
import { timeAgo } from '@/lib/time';
import { AdminService } from '@/services/admin-service';
import type { DeliveryKind } from '@/types/admin';
import { DeliveryPanel } from '../components/DeliveryPanel';
import { Card, Fact, Facts, Row, consoleStyles, errorText } from '../components/parts';
import { CAPPED_NOTE, CHARGES_TAB, DELIVERY_TABS, KIND_LABEL, LATE_TEXT, NO_CHARGES, NO_DELIVERIES, NO_REPORT, REPORT_DAYS, REPORT_NOTE, REPORT_TAB, chargeLine, chargeText, deliveryLine, orderStatusText, reportFacts, reportTitle, wayText, type DeliveryTab } from '../lib/deliveries';

const TABS = [...DELIVERY_TABS, CHARGES_TAB, REPORT_TAB].map((t) => ({ key: t.value, label: t.label }));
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

const DAYS = REPORT_DAYS.map((n) => ({ key: String(n), label: `Last ${n} days` }));
const cityName = (city: string) => city.replace(/(^|\s)\S/g, (c) => c.toUpperCase());

/** How each way of delivering did, by city. A report only. */
function Report() {
  const token = useAuthToken();
  const [days, setDays] = useState('30');
  const [city, setCity] = useState('');
  const { data, loading, error, reload } = useAsyncResource(() => AdminService.deliveryReport(token, Number(days), city || undefined), `${days}|${city}`);
  const cities = [{ key: '', label: 'Every city' }, ...[...new Set([...(data?.cities ?? []), ...(city ? [city] : [])])].map((c) => ({ key: c, label: cityName(c) }))];
  return (
    <FlatList
      data={data && !loading ? data.lines : []}
      keyExtractor={reportTitle}
      contentContainerStyle={consoleStyles.list}
      ListHeaderComponent={
        <View style={styles.filters}>
          <ChoiceChips options={DAYS} value={days} onChange={setDays} secondary />
          <ChoiceChips options={cities} value={city} onChange={setCity} secondary />
          {data?.lines.length && !loading ? <Text style={consoleStyles.muted}>{`${data.orders} ${data.orders === 1 ? 'order' : 'orders'}. ${REPORT_NOTE}${data.capped ? ` ${CAPPED_NOTE}` : ''}`}</Text> : null}
        </View>
      }
      ListEmptyComponent={
        loading ? (
          <Skeleton height={160} radius={14} />
        ) : error ? (
          <EmptyState icon="cloud-offline-outline" title="Could not load the report" message={errorText(error)} actionLabel="Try again" onAction={reload} />
        ) : (
          <EmptyState icon="stats-chart-outline" title={NO_REPORT} />
        )
      }
      renderItem={({ item: l }) => (
        <Card>
          <Text style={consoleStyles.body}>{reportTitle(l)}</Text>
          <Facts>
            {reportFacts(l).map(([label, value]) => (
              <Fact key={label} label={label} value={value} />
            ))}
          </Facts>
        </Card>
      )}
    />
  );
}

/** Print, shop and grocery orders to deliver: not accepted yet, nobody sent, trip cancelled, and on the way. */
export function DeliveriesScreen() {
  const router = useRouter();
  const [tab, setTab] = useState<DeliveryTab | typeof CHARGES_TAB.value | typeof REPORT_TAB.value>('stopped');
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<DeliveryKind | 'all'>('all');

  useEffect(() => {
    const t = setTimeout(() => setQ(text.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(t);
  }, [text]);

  const listed = tab !== 'charges' && tab !== 'report';
  return (
    <SafeAreaView style={styles.container}>
      <View style={consoleStyles.pad}>
        <ScreenHeader title="Deliveries" onBack={() => router.back()} />
      </View>
      <View style={styles.controls}>
        {!listed ? null : <InputField value={text} onChangeText={setText} placeholder="Shop, city or order number" autoCorrect={false} returnKeyType="search" maxLength={60} accessibilityLabel="Find an order" />}
        <SegmentedTabs options={TABS} value={tab} onChange={setTab} />
        {!listed ? null : <ChoiceChips options={KINDS} value={kind} onChange={setKind} secondary />}
      </View>
      {tab === 'charges' ? <Charges /> : tab === 'report' ? <Report /> : <Deliveries key={`${tab}|${kind}|${q}`} status={tab} kind={kind} q={q} />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Brand.bg },
  filters: { gap: Spacing.two },
  controls: { gap: Spacing.two, paddingHorizontal: Spacing.three, paddingBottom: Spacing.two },
});
