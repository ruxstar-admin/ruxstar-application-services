import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { ListRow } from '@/components/ui/ListRow';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Fonts, Radius, Spacing, Typography } from '@/constants/theme';
import { BusinessCard } from '@/features/vendor/components/BusinessCard';
import { ResumeSignup } from '@/features/vendor/components/ResumeSignup';
import { VendorTabScreen } from '@/features/vendor/components/VendorTabScreen';
import { useBusinessChoice } from '@/features/vendor/hooks/use-business-choice';
import { useBusinessCatalog } from '@/features/vendor/hooks/use-business-catalog';
import { useVendorBusinesses } from '@/features/vendor/hooks/use-vendor-businesses';
import { betaModules, inStatus } from '@/features/vendor/lib/business-modules';
import { ALL_ORDERS, moreBusinessLinks, type BusinessLink } from '@/features/vendor/lib/vendor-links';
import { Feedback } from '@/lib/haptics';
import type { Business } from '@/types/business';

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

/** Every business as a card, each with its own Open switch and shortcuts, and Add business at the top. */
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
  const [, chooseBusiness] = useBusinessChoice(businesses.data);
  const [more, setMore] = useState<Business | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const follow = (b: Business, link: BusinessLink) => {
    if (link.href === ALL_ORDERS) chooseBusiness(b.id);
    router.push(link.href);
  };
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
                onLink={(link) => follow(b, link)}
                onMore={() => {
                  setMore(b);
                  setMoreOpen(true);
                }}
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
      <BottomSheet visible={moreOpen} onClose={() => setMoreOpen(false)} title={more?.name}>
        {more
          ? moreBusinessLinks(more).map((l) => (
              <ListRow
                key={l.label}
                title={l.label}
                onPress={() => {
                  setMoreOpen(false);
                  follow(more, l);
                }}
              />
            ))
          : null}
      </BottomSheet>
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
