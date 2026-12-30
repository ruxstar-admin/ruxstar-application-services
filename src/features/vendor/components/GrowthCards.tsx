import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { Dropdown } from '@/components/ui/Dropdown';
import { ListRow } from '@/components/ui/ListRow';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { dayName, lastDays, PERIODS } from '@/features/vendor/lib/earnings';
import { conversionText, ratingText, visitsCounted } from '@/features/vendor/lib/growth';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { VendorDashboardService as Api } from '@/services/vendor-dashboard-service';

const Stat = ({ value, label }: { value: string; label: string }) => (
  <View style={styles.stat}>
    <Text style={styles.statValue}>{value}</Text>
    <Text style={styles.muted}>{label}</Text>
  </View>
);

function Table({ heads, rows }: { heads: [string, string]; rows: { key: string; name: string; values: [string, string] }[] }) {
  return (
    <View>
      <Text style={styles.section}>By business</Text>
      <View style={styles.tableRow}>
        <Text style={[styles.muted, styles.name]}>Business</Text>
        {heads.map((h) => (
          <Text key={h} style={[styles.muted, styles.cell]}>
            {h}
          </Text>
        ))}
      </View>
      {rows.map((r) => (
        <View key={r.key} style={styles.tableRow} accessible accessibilityLabel={`${r.name}: ${heads[0]} ${r.values[0]}, ${heads[1]} ${r.values[1]}`}>
          <Text style={[styles.text, styles.name]}>{r.name}</Text>
          {r.values.map((v, i) => (
            <Text key={heads[i]} style={[styles.text, styles.cell]}>
              {v}
            </Text>
          ))}
        </View>
      ))}
    </View>
  );
}

/** Ratings, with one tap to the reviews that wait for a reply. */
function Ratings({ business }: { business?: string }) {
  const router = useRouter();
  const token = useAuthToken();
  const { data, loading, error, reload } = useAsyncResource(() => Api.reviews(token, business));
  useRefetchOnFocus(reload);
  return (
    <View style={styles.block}>
      <Text style={styles.section}>Reviews</Text>
      <AsyncBoundary loading={loading} error={error} hasData={!!data} onRetry={reload} skeletonRows={1}>
        {!data ? null : data.count === 0 ? (
          <Text style={styles.muted}>No reviews yet.</Text>
        ) : (
          <>
            {data.businesses.length > 1 ? <Text style={styles.muted}>{`All businesses: ${ratingText(data)}`}</Text> : null}
            <View style={styles.list}>
              {data.businesses.map((b) => (
                <ListRow
                  key={b.id}
                  icon="star-outline"
                  title={b.name}
                  subtitle={ratingText(b)}
                  onPress={() => router.push({ pathname: '/(vendor)/businesses/[id]/reviews', params: { id: b.id, ...(b.unanswered ? { unanswered: '1' } : {}) } })}
                />
              ))}
            </View>
          </>
        )}
      </AsyncBoundary>
    </View>
  );
}

/** Tips from demand nearby. Nothing shows until enough people are behind a number. */
function DemandTips({ business }: { business?: string }) {
  const token = useAuthToken();
  const { data } = useAsyncResource(() => Api.demand(token, business), `demand|${business ?? ''}`);
  if (!data?.tips.length) return null;
  const several = new Set(data.tips.map((t) => t.business.id)).size > 1;
  return (
    <View style={styles.block}>
      <Text style={styles.section}>Demand near you</Text>
      <View style={styles.card}>
        {data.tips.map((t) => (
          <View key={`${t.business.id}|${t.title}`} style={styles.stat}>
            <Text style={styles.text}>{t.title}</Text>
            <Text style={styles.muted}>{several ? `${t.business.name} · ${t.detail}` : t.detail}</Text>
          </View>
        ))}
        <Text style={styles.muted}>From the last 4 weeks, added up. We never show single customers or shops.</Text>
      </View>
    </View>
  );
}

/** Ratings, new and returning customers, and page visits with how many bought. Same as the website. */
export function GrowthCards({ business }: { business?: string }) {
  const token = useAuthToken();
  const [period, setPeriod] = useState('30');
  const days = lastDays(Number(period));
  const key = `${days.from}:${days.to}`;
  const customers = useAsyncResource(() => Api.customers(token, days, business), key);
  const visits = useAsyncResource(() => Api.visits(token, days, business), key);
  useRefetchOnFocus(customers.reload);
  useRefetchOnFocus(visits.reload);
  const people = customers.data;
  const seen = visits.data;
  const counted = !!seen && visitsCounted(seen);
  const several = !business && !!people && people.businesses.length > 1;

  return (
    <>
      <Ratings business={business} />
      <DemandTips business={business} />
      <View style={styles.block}>
        <Text style={styles.section}>Customers and visits</Text>
        <View style={styles.filters}>
          <Dropdown title="Period" icon="calendar-outline" options={PERIODS.map((p) => ({ key: String(p.days), label: p.label as string }))} value={period} onChange={setPeriod} />
        </View>

        <AsyncBoundary loading={customers.loading} error={customers.error} hasData={!!people} onRetry={customers.reload} skeletonRows={1}>
          {people ? (
            <View style={styles.card}>
              <Text style={styles.title}>Customers</Text>
              {people.new + people.returning ? (
                <View style={styles.stats}>
                  <Stat value={String(people.new)} label="New" />
                  <Stat value={String(people.returning)} label="Returning" />
                </View>
              ) : (
                <Text style={styles.muted}>No customers in these days.</Text>
              )}
              {several ? <Table heads={['New', 'Returning']} rows={people.businesses.map((b) => ({ key: b.id, name: b.name, values: [String(b.new), String(b.returning)] }))} /> : null}
              <Text style={styles.muted}>
                {`New customers bought for the first time in these days. Returning ones had bought before. Each person counts once, and orders refunded in full don't count.${
                  several ? ' The totals cover all your businesses together, so they can differ from the rows added up.' : ''
                }`}
              </Text>
            </View>
          ) : null}
        </AsyncBoundary>

        <AsyncBoundary loading={visits.loading} error={visits.error} hasData={!!seen} onRetry={visits.reload} skeletonRows={1}>
          {seen ? (
            <View style={styles.card}>
              <Text style={styles.title}>Page visits</Text>
              {!counted ? (
                <Text style={styles.muted}>Not enough data yet. Visits are counted from now on.</Text>
              ) : seen.visitors === 0 ? (
                <Text style={styles.muted}>No visits in these days.</Text>
              ) : (
                <View style={styles.stats}>
                  <Stat value={String(seen.views)} label="Views" />
                  <Stat value={String(seen.visitors)} label="Visitors" />
                  <Stat value={conversionText(seen)!} label="Conversion" />
                </View>
              )}
              {counted && !business && seen.businesses.length > 1 ? (
                <Table heads={['Visitors', 'Conversion']} rows={seen.businesses.map((b) => ({ key: b.id, name: b.name, values: [String(b.visitors), conversionText(b) ?? ''] }))} />
              ) : null}
              {counted && seen.since! > seen.from ? <Text style={styles.muted}>{`Visits are counted from ${dayName(seen.since!)}. Earlier days aren't included.`}</Text> : null}
              {counted ? (
                <Text style={styles.muted}>
                  {`Conversion = visitors who bought after visiting ÷ all visitors${seen.visitors ? ` (${seen.buyers} ÷ ${seen.visitors})` : ''}. Your own visits aren't counted.`}
                </Text>
              ) : null}
            </View>
          ) : null}
        </AsyncBoundary>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  block: { gap: Spacing.two },
  section: { ...Typography.overline, color: Brand.textMuted, marginTop: Spacing.two },
  filters: { flexDirection: 'row' },
  list: { backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border, borderRadius: Radius.lg, paddingHorizontal: Spacing.three },
  card: { gap: Spacing.three, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border, borderRadius: Radius.lg, padding: Spacing.three },
  title: { ...Typography.heading, color: Brand.text },
  stats: { flexDirection: 'row', flexWrap: 'wrap', columnGap: Spacing.four, rowGap: Spacing.two },
  stat: { gap: 2 },
  statValue: { ...Typography.title, color: Brand.text, fontVariant: ['tabular-nums'] },
  text: { ...Typography.body, color: Brand.text, fontVariant: ['tabular-nums'] },
  muted: { ...Typography.caption, color: Brand.textMuted },
  tableRow: { flexDirection: 'row', gap: Spacing.two, paddingVertical: Spacing.two, borderBottomWidth: 1, borderBottomColor: Brand.border },
  name: { flex: 1 },
  cell: { width: 84, textAlign: 'right' },
});
