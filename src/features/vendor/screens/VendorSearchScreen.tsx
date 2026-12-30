import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { Dropdown } from '@/components/ui/Dropdown';
import { InputField } from '@/components/ui/InputField';
import { ListRow } from '@/components/ui/ListRow';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { useVendorBusinesses } from '@/features/vendor/hooks/use-vendor-businesses';
import { foundHref, groupFound } from '@/features/vendor/lib/growth';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { VendorDashboardService } from '@/services/vendor-dashboard-service';
import type { Found } from '@/types/vendor-dashboard';

const ICON: Record<Found['kind'], keyof typeof Ionicons.glyphMap> = { order: 'receipt-outline', booking: 'calendar-outline', product: 'cube-outline', invoice: 'document-text-outline' };
const WAIT_MS = 300;

/** Finds an order, booking, product or invoice across the vendor's businesses. Same as the website. */
export function VendorSearchScreen() {
  const router = useRouter();
  const token = useAuthToken();
  const params = useLocalSearchParams<{ business?: string }>();
  const businesses = useVendorBusinesses();
  const [text, setText] = useState('');
  const [business, setBusiness] = useState(params.business ?? '');
  const [asked, setAsked] = useState('');
  const found = useAsyncResource(async () => ({ asked, list: asked ? await VendorDashboardService.search(token, asked, business || undefined) : [] }), `${asked}|${business}`);

  useEffect(() => {
    const timer = setTimeout(() => setAsked(text.trim()), WAIT_MS);
    return () => clearTimeout(timer);
  }, [text]);

  const list = found.data?.asked === asked ? found.data.list : undefined;

  return (
    <ScreenContainer title="Search">
      <InputField
        label="Order number, customer, product or invoice"
        value={text}
        onChangeText={setText}
        maxLength={60}
        autoFocus
        autoCorrect={false}
        returnKeyType="search"
        placeholder="For example: #90000013"
      />
      {(businesses.data?.length ?? 0) > 1 ? (
        <View style={styles.filters}>
          <Dropdown
            title="All businesses"
            icon="storefront-outline"
            options={[{ key: '', label: 'All businesses' }, ...businesses.data!.map((b) => ({ key: b.id, label: b.name }))]}
            value={business}
            onChange={setBusiness}
          />
        </View>
      ) : null}
      {asked ? (
        <AsyncBoundary loading={!list && !found.error} error={found.error} hasData={!!list && !found.error} onRetry={found.reload} skeletonRows={2}>
          {list?.length === 0 ? <Text style={styles.muted}>{`Nothing found for “${asked}”.`}</Text> : null}
          {groupFound(list ?? []).map(({ key, title, items }) => (
            <View key={key} style={styles.block}>
              <Text style={styles.section}>{title}</Text>
              <View style={styles.list}>
                {items.map((f) => (
                  <ListRow key={f.id} icon={ICON[f.kind]} title={f.title} subtitle={f.detail} onPress={() => router.push(foundHref(f))} />
                ))}
              </View>
            </View>
          ))}
        </AsyncBoundary>
      ) : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  filters: { flexDirection: 'row' },
  block: { gap: Spacing.two },
  section: { ...Typography.overline, color: Brand.textMuted },
  list: { backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border, borderRadius: Radius.lg, paddingHorizontal: Spacing.three },
  muted: { ...Typography.body, color: Brand.textMuted },
});
