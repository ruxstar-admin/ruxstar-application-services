import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { Dropdown } from '@/components/ui/Dropdown';
import { ListRow } from '@/components/ui/ListRow';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { DashboardCards } from '@/features/vendor/components/DashboardCards';
import { CreateLinks } from '@/features/vendor/components/CreateLinks';
import { EarningsCard } from '@/features/vendor/components/EarningsCard';
import { GrowthCards } from '@/features/vendor/components/GrowthCards';
import { HelpCard } from '@/features/vendor/components/HelpCard';
import { CountTile, CountTiles } from '@/features/vendor/components/CountTile';
import { VendorTabScreen } from '@/features/vendor/components/VendorTabScreen';
import { useBusinessChoice } from '@/features/vendor/hooks/use-business-choice';
import { useVendorBusinesses } from '@/features/vendor/hooks/use-vendor-businesses';
import { WORKS_ON, couponShops } from '@/features/coupons/lib/coupons';
import { inStatus, listOf, moduleInfo, statusOf } from '@/features/vendor/lib/business-modules';
import { setupLine, setupPath, setupScore } from '@/features/vendor/lib/setup';
import { indiaDay, whenText } from '@/features/vendor/lib/dashboard';
import { nextMoney } from '@/features/vendor/lib/earnings';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { money } from '@/features/vendor/lib/pod';
import { BusinessService } from '@/services/business-service';

const COUNTS = [
  { status: 'open', label: 'Open' },
  { status: 'closed', label: 'Closed' },
  { status: 'draft', label: 'Drafts' },
] as const;

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.muted}>{label}</Text>
    </View>
  );
}

/** The portal's first tab: counts, what still needs setting up, and the balance. Opening and closing is per business, on Businesses. */
export function VendorDashboardScreen() {
  const router = useRouter();
  const token = useAuthToken();
  const businesses = useVendorBusinesses();
  const payments = useAsyncResource(() => BusinessService.payments(token));
  useRefetchOnFocus(payments.reload);
  const [business, choose] = useBusinessChoice(businesses.data);
  const all = businesses.data ?? [];
  const chosen = all.find((b) => b.id === business);
  const list = chosen ? [chosen] : all;
  const next = nextMoney(payments.data?.upcoming ?? []);
  const held = (payments.data?.upcoming ?? []).filter((u) => u.held);
  const drafts = list.filter((b) => b.status === 'draft' && !b.suspension);

  return (
    <VendorTabScreen title="Dashboard" onRefresh={() => (businesses.reload(), payments.reload())}>
      <AsyncBoundary loading={businesses.loading} error={businesses.error} hasData={!!businesses.data} onRetry={businesses.reload} skeletonRows={4}>
        {all.length > 1 ? (
          <View style={styles.pick}>
            <Dropdown
              title="All businesses"
              icon="storefront-outline"
              options={[{ key: '', label: 'All businesses' }, ...all.map((b) => ({ key: b.id, label: b.name }))]}
              value={business ?? ''}
              onChange={(id) => choose(id || undefined)}
            />
          </View>
        ) : null}
        {list.length ? (
          <View style={styles.listCard}>
            <ListRow
              icon="search-outline"
              title="Search"
              subtitle="Orders, bookings, products and invoices"
              onPress={() => router.push({ pathname: '/(vendor)/search', params: business ? { business } : {} })}
            />
          </View>
        ) : null}
        {list.length ? <CreateLinks businesses={list} /> : null}
        {list.length ? <DashboardCards key={business ?? 'all'} business={business} businesses={list} /> : null}
        {list.length ? (
          <>
            {chosen ? (
              <View style={styles.listCard}>
                <ListRow
                  icon="storefront-outline"
                  title={chosen.name}
                  subtitle={`${statusOf(chosen).label} · ${moduleInfo(chosen.module).label}`}
                  onPress={() => router.push({ pathname: '/(vendor)/businesses/[id]', params: { id: chosen.id } })}
                />
              </View>
            ) : (
              <CountTiles>
                {COUNTS.map(({ status, label }) => (
                  <CountTile
                    key={status}
                    value={String(list.filter((b) => inStatus(b, status)).length)}
                    label={label}
                    onPress={() => router.navigate({ pathname: '/(vendor)/(tabs)/shops', params: { status } })}
                  />
                ))}
              </CountTiles>
            )}

            {drafts.length ? (
              <>
                <Text style={styles.section}>Finish setting up</Text>
                <View style={styles.listCard}>
                  {drafts.map((b) => (
                    <ListRow
                      key={b.id}
                      icon="construct-outline"
                      title={b.name}
                      subtitle={setupLine(b)}
                      onPress={() => router.push({ pathname: setupPath(setupScore(b)?.next ?? null), params: { id: b.id } })}
                    />
                  ))}
                </View>
              </>
            ) : null}
          </>
        ) : (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Open your first business</Text>
            <Text style={styles.muted}>Print on demand, events, coaching, stays or sports grounds. You can run up to 10.</Text>
            <PrimaryButton label="Add a business" onPress={() => router.push('/(vendor)/businesses/new')} />
          </View>
        )}
      </AsyncBoundary>

      {list.length ? <EarningsCard key={business ?? 'all'} business={business} /> : null}

      {payments.data ? (
        <Pressable accessibilityRole="button" onPress={() => router.navigate('/(vendor)/(tabs)/payments')} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
          <View style={styles.cardHead}>
            <Text style={styles.cardTitle}>{chosen ? 'Payments, all businesses' : 'Payments'}</Text>
            <Ionicons name="chevron-forward" size={18} color={Brand.textMuted} />
          </View>
          <View style={styles.stats}>
            <Stat value={money(payments.data.balance.available)} label="Available to withdraw" />
            <Stat value={money(payments.data.balance.pending)} label="Pending" />
            <Stat value={money(payments.data.balance.paidOut)} label="Paid out" />
          </View>
          {next ? (
            <Text style={styles.muted}>{`Next: ${money(next.amount)} from order #${next.orderNo} can be withdrawn from ${whenText(indiaDay(next.availableAt), next.availableAt).replace(/^To/, 'to')}`}</Text>
          ) : null}
          {held.length ? (
            <View style={styles.method}>
              <Ionicons name="alert-circle-outline" size={18} color={Brand.warning} />
              <Text style={styles.methodText}>{`${held.length === 1 ? `Order #${held[0]!.orderNo} is` : `${held.length} orders are`} on hold until a problem or return is settled`}</Text>
            </View>
          ) : null}
          {!payments.data.payoutMethod ? (
            <View style={styles.method}>
              <Ionicons name="alert-circle-outline" size={18} color={Brand.warning} />
              <Text style={styles.methodText}>Add the bank account or UPI ID you get paid to</Text>
            </View>
          ) : null}
        </Pressable>
      ) : null}

      {list.length ? <GrowthCards key={`growth-${business ?? 'all'}`} business={business} /> : null}

      <HelpCard business={list.length === 1 ? list[0] : undefined} />

      <View style={styles.listCard}>
        {couponShops(list).length ? (
          <ListRow icon="pricetag-outline" title="Coupons" subtitle={`Discounts on ${listOf(WORKS_ON.filter((m) => list.some((b) => b.module === m.key)).map((m) => m.what))}`} onPress={() => router.push('/(vendor)/coupons')} />
        ) : null}
        <ListRow icon="card-outline" title="Ruxstar Card" subtitle="Your verified member card" onPress={() => router.push('/(vendor)/card')} />
      </View>
    </VendorTabScreen>
  );
}

const styles = StyleSheet.create({
  pick: { flexDirection: 'row' },
  card: { backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border, borderRadius: Radius.lg, padding: Spacing.three, gap: Spacing.three },
  listCard: { backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border, borderRadius: Radius.lg, paddingHorizontal: Spacing.three },
  pressed: { opacity: 0.7 },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardTitle: { ...Typography.heading, color: Brand.text },
  section: { ...Typography.overline, color: Brand.textMuted, marginTop: Spacing.two },
  stats: { flexDirection: 'row', flexWrap: 'wrap', columnGap: Spacing.four, rowGap: Spacing.two },
  stat: { gap: 2 },
  statValue: { ...Typography.title, color: Brand.text },
  muted: { ...Typography.caption, color: Brand.textMuted },
  method: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  methodText: { ...Typography.caption, fontSize: 14, color: Brand.text, flex: 1 },
});
