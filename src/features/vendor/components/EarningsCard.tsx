import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { Dropdown } from '@/components/ui/Dropdown';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Fonts, Radius, Spacing, Typography } from '@/constants/theme';
import { dayName, lastDays, PERIODS } from '@/features/vendor/lib/earnings';
import type { Days } from '@/features/vendor/lib/days';
import { money } from '@/features/vendor/lib/pod';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { VendorDashboardService } from '@/services/vendor-dashboard-service';
import { DateRange } from './DateRange';
import { EarningsChart } from './EarningsChart';

const CUSTOM = 'custom';
const ordersText = (n: number) => (n === 1 ? '1 order' : `${n} orders`);

const Row = ({ label, value, total }: { label: string; value: string; total?: boolean }) => (
  <View style={[styles.row, total && styles.total]}>
    <Text style={[styles.rowLabel, total && styles.strong]}>{label}</Text>
    <Text style={[styles.amount, total && styles.strong]}>{value}</Text>
  </View>
);

function Table({ first, rows }: { first: string; rows: { key: string; name: string; sales: number; earnings: number }[] }) {
  return (
    <View>
      <View style={styles.tableRow}>
        <Text style={[styles.head, styles.name]}>{first}</Text>
        <Text style={[styles.head, styles.cell]}>Sales</Text>
        <Text style={[styles.head, styles.cell]}>Earnings</Text>
      </View>
      {rows.map((r) => (
        <View key={r.key} style={styles.tableRow} accessible accessibilityLabel={`${r.name}: sales ${money(r.sales)}, earnings ${money(r.earnings)}`}>
          <Text style={[styles.amount, styles.name]}>{r.name}</Text>
          <Text style={[styles.amount, styles.cell]}>{money(r.sales)}</Text>
          <Text style={[styles.amount, styles.cell]}>{money(r.earnings)}</Text>
        </View>
      ))}
    </View>
  );
}

/** What was sold and earned: today, over a period, day by day and for each business. Same as the website. */
export function EarningsCard({ business }: { business?: string }) {
  const token = useAuthToken();
  const [period, setPeriod] = useState('30');
  const [picked, setPicked] = useState<Days>({});
  const [each, setEach] = useState(false);
  const days = period === CUSTOM ? picked : lastDays(Number(period));
  const { data, loading, error, reload } = useAsyncResource(() => VendorDashboardService.earnings(token, days, business), `${days.from}:${days.to}`);
  useRefetchOnFocus(reload);

  return (
    <View style={styles.block}>
      <Text style={styles.section}>Sales and earnings</Text>
      <View style={styles.filters}>
        <Dropdown
          title="Period"
          icon="calendar-outline"
          options={[...PERIODS.map((p) => ({ key: String(p.days), label: p.label as string })), { key: CUSTOM, label: 'Choose dates' }]}
          value={period}
          onChange={(next) => {
            if (next === CUSTOM) setPicked(lastDays(Number(period) || 30));
            setPeriod(next);
          }}
        />
        {period === CUSTOM ? <DateRange days={picked} onChange={setPicked} /> : null}
      </View>
      <AsyncBoundary loading={loading} error={error} hasData={!!data} onRetry={reload} skeletonRows={2}>
        {data ? (
          <View style={styles.card}>
            <View style={styles.stats}>
              <View style={styles.stat}>
                <Text style={styles.statValue}>{money(data.today.sales)}</Text>
                <Text style={styles.muted}>{`Today's sales, ${ordersText(data.today.orders)}`}</Text>
              </View>
              <View style={styles.stat}>
                <Text style={styles.statValue}>{money(data.today.earnings)}</Text>
                <Text style={styles.muted}>Today&apos;s earnings</Text>
              </View>
            </View>
            <Text style={styles.muted}>
              Today is India time, from midnight. Sales are what customers paid, fees included and before refunds. Earnings are your share after fees, refunds and delivery.
            </Text>
            <Text style={styles.title}>{`${dayName(data.from)} to ${dayName(data.to)}`}</Text>
            {data.orders || data.earnings ? (
              <>
                <EarningsChart days={data.days} />
                <View>
                  <Row label={`Sales, ${ordersText(data.orders)}`} value={money(data.sales)} />
                  <Row label="Your share, after Ruxstar's fees" value={money(data.earnings + data.refunds + data.delivery)} />
                  {data.refunds ? <Row label="Refunds" value={`−${money(data.refunds)}`} /> : null}
                  {data.delivery ? <Row label="Riders and couriers" value={`−${money(data.delivery)}`} /> : null}
                  <Row label="Your earnings" value={money(data.earnings)} total />
                </View>
                {!business && data.businesses.length > 1 ? (
                  <>
                    <Text style={styles.section}>By business</Text>
                    <Table first="Business" rows={data.businesses.map((b) => ({ ...b, key: b.id }))} />
                  </>
                ) : null}
                <TextLink label={each ? 'Hide each day' : 'See each day'} onPress={() => setEach(!each)} />
                {each ? <Table first="Day" rows={[...data.days].reverse().map((d) => ({ ...d, key: d.day, name: dayName(d.day) }))} /> : null}
              </>
            ) : (
              <Text style={styles.muted}>No sales in these days.</Text>
            )}
          </View>
        ) : null}
      </AsyncBoundary>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: Spacing.two },
  section: { ...Typography.overline, color: Brand.textMuted, marginTop: Spacing.two },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  card: { gap: Spacing.three, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border, borderRadius: Radius.lg, padding: Spacing.three },
  stats: { flexDirection: 'row', gap: Spacing.four },
  stat: { flex: 1, minWidth: 0 },
  statValue: { ...Typography.title, color: Brand.text, fontVariant: ['tabular-nums'] },
  title: { ...Typography.heading, color: Brand.text },
  muted: { ...Typography.caption, color: Brand.textMuted },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.three, paddingVertical: Spacing.two },
  rowLabel: { ...Typography.body, color: Brand.textMuted, flexShrink: 1 },
  amount: { ...Typography.body, color: Brand.text, fontVariant: ['tabular-nums'] },
  total: { borderTopWidth: 1, borderTopColor: Brand.border },
  strong: { fontFamily: Fonts.semibold, color: Brand.text },
  tableRow: { flexDirection: 'row', gap: Spacing.two, paddingVertical: Spacing.two, borderBottomWidth: 1, borderBottomColor: Brand.border },
  head: { ...Typography.caption, color: Brand.textMuted },
  name: { flex: 1 },
  cell: { width: 92, textAlign: 'right' },
});
