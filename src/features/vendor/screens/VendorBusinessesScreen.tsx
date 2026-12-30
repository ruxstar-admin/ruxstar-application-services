import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Fonts, Radius, Spacing, Typography } from '@/constants/theme';
import { BusinessCard } from '@/features/vendor/components/BusinessCard';
import { ResumeSignup } from '@/features/vendor/components/ResumeSignup';
import { VendorTabScreen } from '@/features/vendor/components/VendorTabScreen';
import { useBusinessCatalog } from '@/features/vendor/hooks/use-business-catalog';
import { useVendorBusinesses } from '@/features/vendor/hooks/use-vendor-businesses';
import { betaModules, inStatus } from '@/features/vendor/lib/business-modules';
import { Feedback } from '@/lib/haptics';

const ALL = 'all';
const STATUSES = [
  { key: 'open', label: 'Open', none: 'No open businesses' },
  { key: 'closed', label: 'Closed', none: 'No closed businesses' },
  { key: 'draft', label: 'Drafts', none: 'No drafts' },
] as const;

/** Matches the API's cap. */
const MAX_BUSINESSES = 10;

function AddButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        Feedback.tap();
        onPress();
      }}
      hitSlop={6}
      style={({ pressed }) => [styles.add, pressed && styles.pressed]}
    >
      <Ionicons name="add" size={18} color={Brand.text} />
      <Text style={styles.addText}>Add business</Text>
    </Pressable>
  );
}

/** Every business as a card, each with its own Open switch, and Add business at the top. */
export function VendorBusinessesScreen() {
  const router = useRouter();
  const businesses = useVendorBusinesses();
  const catalog = useBusinessCatalog();
  const beta = betaModules(catalog.data?.categories ?? []);
  const list = businesses.data ?? [];
  // In the address, so the dashboard's counts open the list they counted.
  const params = useLocalSearchParams<{ status?: string }>();
  const filter = STATUSES.find((s) => s.key === params.status);
  const shown = filter ? list.filter((b) => inStatus(b, filter.key)) : list;
  const show = (status: string) => router.setParams({ status });
  const canAdd = !!businesses.data && list.length < MAX_BUSINESSES;

  return (
    <VendorTabScreen title="Businesses" onRefresh={businesses.reload} action={canAdd ? <AddButton onPress={() => router.push('/(vendor)/businesses/new')} /> : undefined}>
      <AsyncBoundary loading={businesses.loading} error={businesses.error} hasData={!!businesses.data} onRetry={businesses.reload} skeletonRows={4}>
        {businesses.failure ? <ErrorBanner message={businesses.failure} /> : null}
        {filter ? <TextLink label="Back to dashboard" onPress={() => router.navigate('/(vendor)/(tabs)/dashboard')} /> : null}
        {canAdd ? <ResumeSignup /> : null}
        {list.length ? (
          <View style={styles.chips}>
            <ChoiceChips
              options={[{ key: ALL, label: `All (${list.length})` }, ...STATUSES.map((s) => ({ key: s.key, label: `${s.label} (${list.filter((b) => inStatus(b, s.key)).length})` }))]}
              value={filter?.key ?? ALL}
              onChange={show}
              secondary
            />
          </View>
        ) : null}
        {filter && list.length && !shown.length ? (
          <EmptyState icon="storefront-outline" title={filter.none} actionLabel="Show all businesses" onAction={() => show(ALL)} />
        ) : list.length ? (
          <View style={styles.grid}>
            {shown.map((b) => (
              <BusinessCard
                key={b.id}
                business={b}
                beta={beta.has(b.module)}
                busy={businesses.busy.has(b.id)}
                onPress={() => router.push({ pathname: '/(vendor)/businesses/[id]', params: { id: b.id } })}
                onToggle={(open) => businesses.setOne(b, open)}
              />
            ))}
          </View>
        ) : (
          <EmptyState
            icon="storefront-outline"
            title="Open your first business"
            message="Each business runs in one category. If you do two things, like printing and a clothing shop, add a business for each."
            actionLabel="Add business"
            onAction={() => router.push('/(vendor)/businesses/new')}
          />
        )}
        {list.length >= MAX_BUSINESSES ? <Text style={styles.hint}>{`You have the most businesses one vendor can run (${MAX_BUSINESSES}).`}</Text> : null}
      </AsyncBoundary>
    </VendorTabScreen>
  );
}

const styles = StyleSheet.create({
  chips: { marginHorizontal: -Spacing.three },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: Spacing.three },
  hint: { ...Typography.caption, color: Brand.textFaint, textAlign: 'center' },
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Radius.pill,
    backgroundColor: Brand.primary,
  },
  pressed: { opacity: 0.8 },
  addText: { ...Typography.caption, fontFamily: Fonts.semibold, color: Brand.text },
});
