import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { Dropdown } from '@/components/ui/Dropdown';
import { EmptyState } from '@/components/ui/EmptyState';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { DateRange } from '@/features/vendor/components/DateRange';
import { dayName, lastDays, shortMoney } from '@/features/vendor/lib/earnings';
import { money } from '@/features/vendor/lib/pod';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { AdminService } from '@/services/admin-service';
import { useAuthStore } from '@/stores/auth-store';
import type { Trend, TrendsFilter } from '@/types/admin';
import type { BusinessModule } from '@/types/business';
import { useCan } from '../access';
import { cityLabel, FIRST_VIEW, GROWTH_PERIODS, growthQuery, pointsOf, sumAt, type GrowthView } from '../lib/growth';
import { MODULE_CHOICES } from '../lib/more-filters';
import { useGrowthStore } from '../stores/growth-store';
import { TrendChart } from './TrendChart';

const count = (n: number) => n.toLocaleString('en-IN');

function Chart({ title, points, series, asMoney, open, onOpen }: { title: string; points: ReturnType<typeof pointsOf>; series: ({ label: string } & Trend)[]; asMoney?: boolean; open?: string; onOpen?: () => void }) {
  const [each, setEach] = useState(false);
  const format = asMoney ? money : count;
  const labels = points.map((p) => p.label);
  const lines = series.map((s) => ({ label: s.label, values: points.map((p) => sumAt(s.days, p.at)) }));
  return (
    <View style={styles.card}>
      <Text style={styles.muted}>{title}</Text>
      <View style={styles.totals}>
        {series.map((s) => (
          <View key={s.label}>
            <Text style={styles.total}>{format(s.total)}</Text>
            {series.length > 1 ? <Text style={styles.muted}>{s.label}</Text> : null}
          </View>
        ))}
      </View>
      {series.some((s) => s.total) ? (
        <>
          <TrendChart name={title} labels={labels} series={lines} format={format} axis={asMoney ? shortMoney : count} />
          <TextLink label={each ? 'Hide every number' : 'See every number'} onPress={() => setEach(!each)} />
          {each ? (
            <View>
              <View style={styles.row}>
                <Text style={[styles.muted, styles.name]}>{points.some((p) => p.at.length > 1) ? 'Week' : 'Day'}</Text>
                {series.map((s) => (
                  <Text key={s.label} style={[styles.muted, styles.cell]}>
                    {s.label}
                  </Text>
                ))}
              </View>
              {labels
                .map((label, i) => (
                  <View key={label} style={styles.row} accessible accessibilityLabel={`${label}: ${lines.map((l) => `${l.label} ${format(l.values[i]!)}`).join(', ')}`}>
                    <Text style={[styles.amount, styles.name]}>{label}</Text>
                    {lines.map((l) => (
                      <Text key={l.label} style={[styles.amount, styles.cell]}>
                        {format(l.values[i]!)}
                      </Text>
                    ))}
                  </View>
                ))
                .reverse()}
            </View>
          ) : null}
        </>
      ) : (
        <Text style={styles.muted}>Nothing in these days.</Text>
      )}
      {open && onOpen && series[0]!.total > 0 ? <TextLink label={open} onPress={onOpen} /> : null}
    </View>
  );
}

/** People, businesses, orders and money over time. The filters are remembered for each account. Same as the website. */
export function Growth() {
  const router = useRouter();
  const token = useAuthToken();
  const userId = useAuthStore((s) => s.userId) ?? '';
  const seesPeople = useCan('users.view');
  const view = useGrowthStore((s) => s.byUser[userId]) ?? FIRST_VIEW;
  const save = useGrowthStore((s) => s.change);
  const change = (next: Partial<GrowthView>) => save(userId, next);
  const { query, problem } = growthQuery(view);
  const asked = JSON.stringify(query ?? null);
  const { data: got, loading, error, reload } = useAsyncResource(async () => (query ? { asked, query, data: await AdminService.trends(token, query) } : null), asked);
  const ready = got?.asked === asked ? got : null;
  const cities = [...new Set([...(got?.data.cities ?? []), ...(view.city ? [view.city] : [])])].sort();
  // Only the filters that list has, as text for the address.
  const params = ({ from, to, city, module }: TrendsFilter) => ({ from, to, ...(city ? { city } : {}), ...(module ? { module } : {}) });

  const charts = () => {
    if (!ready) return null;
    const { days, people, businesses, orders, collected, refunded } = ready.data;
    const points = pointsOf(days);
    if (!people && !businesses && !orders && !collected) {
      return <EmptyState icon="lock-closed-outline" title="Nothing to show here" message="These numbers aren't in your access." />;
    }
    return (
      <>
        <Text style={styles.muted}>
          {`${dayName(ready.query.from)} to ${dayName(ready.query.to)}, India time. Orders count once they are paid, or when they are free.`}
          {view.module && seesPeople ? " People aren't counted for one module." : ''}
        </Text>
        {people ? (
          <Chart
            title="People who joined"
            points={points}
            series={[{ label: 'People', ...people }]}
            open="See these people"
            onOpen={() => router.push({ pathname: '/(admin)/(tabs)/people', params: params(ready.query) })}
          />
        ) : null}
        {businesses ? (
          <Chart
            title="Businesses added"
            points={points}
            series={[{ label: 'Businesses', ...businesses }]}
            open="See these businesses"
            onOpen={() => router.push({ pathname: '/(admin)/businesses', params: params(ready.query) })}
          />
        ) : null}
        {orders ? <Chart title="Orders and bookings" points={points} series={[{ label: 'Orders', ...orders }]} /> : null}
        {collected && refunded ? (
          <Chart
            title="Money"
            asMoney
            points={points}
            series={[
              { label: 'Collected', ...collected },
              { label: 'Refunded', ...refunded },
            ]}
          />
        ) : null}
      </>
    );
  };

  return (
    <View style={styles.block}>
      <View style={styles.filters}>
        <Dropdown
          title="Period"
          icon="calendar-outline"
          options={GROWTH_PERIODS}
          value={view.period}
          onChange={(period) => change({ period, ...(period === 'custom' && view.period !== 'custom' ? lastDays(Number(view.period)) : {}) })}
        />
        {view.period === 'custom' ? <DateRange days={{ from: view.from, to: view.to }} onChange={(days) => change({ from: days.from, to: days.to })} /> : null}
        <Dropdown
          title="Module"
          options={[{ key: '', label: 'Every module' }, ...MODULE_CHOICES]}
          value={view.module ?? ''}
          onChange={(m) => change({ module: (m || undefined) as BusinessModule | undefined })}
        />
        <Dropdown
          title="City"
          icon="location-outline"
          options={[{ key: '', label: 'All cities' }, ...cities.map((c) => ({ key: c, label: cityLabel(c) }))]}
          value={view.city ?? ''}
          onChange={(city) => change({ city: city || undefined })}
        />
      </View>
      {problem ? (
        <Text style={styles.muted}>{problem}</Text>
      ) : (
        <AsyncBoundary loading={loading || (!ready && !error)} error={error} hasData={!!ready} onRetry={reload} skeletonRows={3}>
          {charts()}
        </AsyncBoundary>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: Spacing.three },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  card: { gap: Spacing.two, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border, borderRadius: Radius.lg, padding: Spacing.three },
  totals: { flexDirection: 'row', flexWrap: 'wrap', columnGap: Spacing.four },
  total: { ...Typography.title, color: Brand.text, fontVariant: ['tabular-nums'] },
  muted: { ...Typography.caption, color: Brand.textMuted },
  row: { flexDirection: 'row', gap: Spacing.two, paddingVertical: Spacing.two, borderBottomWidth: 1, borderBottomColor: Brand.border },
  amount: { ...Typography.body, color: Brand.text, fontVariant: ['tabular-nums'] },
  name: { flex: 1 },
  cell: { width: 92, textAlign: 'right' },
});
