import { useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { Dropdown, DropdownRow } from '@/components/ui/Dropdown';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Skeleton } from '@/components/ui/Skeleton';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { errorText } from '@/features/events/lib/messages';
import { moduleInfo } from '@/features/vendor/lib/business-modules';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePaginated } from '@/hooks/use-paginated';
import { Feedback } from '@/lib/haptics';
import { shareText } from '@/lib/share-file';
import { BusinessService } from '@/services/business-service';
import { InvoiceService } from '@/services/invoice-service';
import type { GstModule, InvoiceFilter, InvoiceKind } from '@/types/invoice';
import { InvoiceRow } from '../components/InvoiceRow';
import { businessModule, csvName, exportScope, financialYearToDate, KIND_FILTERS, monthPeriod, pageInPeriod, recentMonths, saleKind, type Period } from '../lib/invoices';
import { orderHref, useInvoicePath } from '../lib/routes';

type Audience = 'customer' | 'vendor';
const MONTHS_SHOWN = 12;

function Results({ audience, filter, period, filtered }: { audience: Audience; filter: InvoiceFilter; period: Period | null; filtered: boolean }) {
  const router = useRouter();
  const token = useAuthToken();
  const path = useInvoicePath(audience);
  const list = usePaginated((cursor) => {
    const fetchPage = (c?: string) => InvoiceService.list(token, audience, { ...filter, limit: period ? 50 : undefined }, c);
    return period ? pageInPeriod(fetchPage, period, cursor) : fetchPage(cursor);
  });

  if (list.loading) {
    return (
      <View style={styles.skeletons} accessibilityLabel="Loading">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} height={72} radius={18} />
        ))}
      </View>
    );
  }
  if (list.error && !list.items.length) {
    return <EmptyState icon="cloud-offline-outline" title="Could not load invoices" message={errorText(list.error)} actionLabel="Try again" onAction={list.retry} />;
  }
  return (
    <FlatList
      data={list.items}
      keyExtractor={(d) => d.id}
      contentContainerStyle={styles.list}
      refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={Brand.primarySoft} />}
      onEndReached={list.loadMore}
      onEndReachedThreshold={0.5}
      renderItem={({ item }) => {
        const order = audience === 'vendor' ? orderHref(item, audience) : null;
        return (
          <InvoiceRow
            doc={{ ...item, total: item.totals.total }}
            detail={audience === 'customer' ? (item.issuer === 'ruxstar' ? 'Ruxstar' : item.business.name) : order ? item.buyer.name : `#${item.order.orderNo} · ${item.buyer.name}`}
            order={order ? { orderNo: item.order.orderNo, onPress: () => router.push(order) } : undefined}
            onPress={() => router.push({ pathname: path, params: { id: item.id } })}
          />
        );
      }}
      ListEmptyComponent={
        <EmptyState
          icon="document-text-outline"
          title={filtered ? 'Nothing matches' : 'No invoices yet'}
          message={
            filtered
              ? 'Try another month, type or business, or clear the filters.'
              : audience === 'customer'
                ? 'When you pay for an order, its GST invoice shows up here. Refunds add a credit note.'
                : 'Ruxstar issues a GST invoice in your business’s name for every paid order, and a credit note for every refund.'
          }
        />
      }
      ListFooterComponent={list.loadingMore ? <ActivityIndicator color={Brand.primarySoft} style={styles.footer} /> : null}
    />
  );
}

/** A business's documents for a period as a CSV file, through the share sheet: what the list is narrowed to, one row per item. */
function ExportCsv({ period, only, narrowed, words }: { period: Period | null; only: Pick<InvoiceFilter, 'business' | 'kind' | 'module'>; narrowed: boolean; words: (string | null | undefined)[] }) {
  const token = useAuthToken();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [openedAt] = useState(Date.now);
  const label = (period ?? financialYearToDate(openedAt)).label;

  const run = async () => {
    const range = period ?? financialYearToDate(Date.now());
    setBusy(true);
    setError(null);
    try {
      const csv = await InvoiceService.exportCsv(token, { from: range.from, to: range.to }, only);
      const shared = await shareText(csv, { name: csvName(range, narrowed), mimeType: 'text/csv' });
      if (shared) Feedback.success();
      else setError("This device can't share files. Export from a phone instead.");
    } catch (err) {
      Feedback.error();
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.export}>
      <PrimaryButton label={`Export ${label} as CSV`} variant="outline" onPress={run} loading={busy} />
      <Text style={styles.hint}>
        {`The CSV will have: ${exportScope([label, ...words])}. ${
          narrowed
            ? 'It leaves out everything else, so clear the filters for your full GST return.'
            : 'For your GST return: every invoice, bill of supply and credit note in that period, one row per item, amounts in rupees.'
        }`}
      </Text>
      {error ? <ErrorBanner message={error} /> : null}
    </View>
  );
}

/**
 * GST documents: a customer's from every business (or one order's, with `orderId`), or a business owner's sales (one
 * business with `business`). Owners can narrow by month, type, kind and business, and export that as CSV.
 */
export function InvoiceListScreen({ audience }: { audience: Audience }) {
  const router = useRouter();
  const token = useAuthToken();
  const { orderId, business, label } = useLocalSearchParams<{ orderId?: string; business?: string; label?: string }>();
  const [kind, setKind] = useState<InvoiceKind | 'all'>('all');
  const [month, setMonth] = useState('all');
  const [only, setOnly] = useState<GstModule | 'all'>('all');
  const [at, setAt] = useState('all');
  const choosing = audience === 'vendor' && !business;
  const businesses = useAsyncResource(() => (choosing ? BusinessService.list(token) : Promise.resolve([])));
  const shops = businesses.data ?? [];
  const kinds = [...new Set(shops.map((b) => saleKind(b.module)))];
  const [openedAt] = useState(Date.now);
  const months = [{ key: 'all', label: 'Any month' }, ...recentMonths(openedAt, MONTHS_SHOWN)];
  const period = month === 'all' ? null : monthPeriod(month);
  const filter: InvoiceFilter = {
    ...(kind === 'all' ? {} : { kind }),
    ...(audience === 'customer' && orderId ? { orderId } : {}),
    ...(audience === 'vendor' && business ? { business } : {}),
    ...(only === 'all' ? {} : { module: only }),
    ...(at === 'all' ? {} : { business: at }),
  };
  const narrowed = kind !== 'all' || only !== 'all' || at !== 'all';
  const clear = () => {
    setKind('all');
    setMonth('all');
    setOnly('all');
    setAt('all');
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.pad}>
        <ScreenHeader title={audience === 'customer' ? 'Invoices' : 'GST invoices'} onBack={() => router.back()} />
        {label ? <Text style={styles.subtitle}>{label}</Text> : null}
      </View>
      <View style={styles.controls}>
        <ChoiceChips options={KIND_FILTERS} value={kind} onChange={setKind} />
        {audience === 'vendor' ? <ChoiceChips options={months} value={month} onChange={setMonth} secondary /> : null}
        {audience === 'vendor' && (shops.length > 1 || narrowed || period) ? (
          <DropdownRow>
            {kinds.length > 1 ? (
              <Dropdown
                title="Kind"
                options={[{ key: 'all' as const, label: 'Every kind' }, ...kinds.map((k) => ({ key: k, label: moduleInfo(businessModule(k)).label }))]}
                value={only}
                onChange={(next) => {
                  setOnly(next);
                  setAt('all');
                }}
              />
            ) : null}
            {shops.length > 1 ? (
              <Dropdown
                title="Business"
                options={[{ key: 'all', label: 'Every business' }, ...shops.filter((b) => only === 'all' || saleKind(b.module) === only).map((b) => ({ key: b.id, label: b.name }))]}
                value={at}
                onChange={setAt}
              />
            ) : null}
            {narrowed || period ? <TextLink label="Clear filters" muted onPress={clear} /> : null}
          </DropdownRow>
        ) : null}
      </View>
      <View style={styles.flex}>
        <Results key={`${kind}|${month}|${only}|${at}`} audience={audience} filter={filter} period={period} filtered={narrowed || !!period} />
      </View>
      {audience === 'vendor' ? <ExportCsv
          period={period}
          only={{ kind: filter.kind, module: filter.module, business: filter.business }}
          narrowed={narrowed}
          words={[
            kind === 'all' ? null : KIND_FILTERS.find((k) => k.key === kind)?.label,
            only === 'all' ? null : moduleInfo(businessModule(only)).label,
            label ?? shops.find((b) => b.id === at)?.name,
          ]}
        /> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Brand.bg },
  flex: { flex: 1 },
  pad: { paddingHorizontal: Spacing.three },
  subtitle: { ...Typography.caption, color: Brand.textMuted, marginTop: -Spacing.two, marginBottom: Spacing.two },
  controls: { gap: Spacing.two, paddingBottom: Spacing.two },
  skeletons: { gap: Spacing.three, paddingHorizontal: Spacing.three, paddingTop: Spacing.two },
  list: { gap: Spacing.two, paddingHorizontal: Spacing.three, paddingBottom: Spacing.four },
  footer: { paddingVertical: Spacing.three },
  export: { gap: Spacing.two, paddingHorizontal: Spacing.three, paddingTop: Spacing.two, paddingBottom: Spacing.three, borderTopWidth: 1, borderTopColor: Brand.border },
  hint: { ...Typography.caption, color: Brand.textFaint },
});
