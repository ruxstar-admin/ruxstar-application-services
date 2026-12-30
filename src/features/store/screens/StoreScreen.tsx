import { useCallback, useEffect, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { Badge } from '@/components/ui/Badge';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { InputField } from '@/components/ui/InputField';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { Fact, Facts, Notice, Section } from '@/features/coaching/components/Parts';
import { ratingLine } from '@/features/reviews/lib/review';
import { PhotoStrip } from '@/features/turf/components/PhotoStrip';
import { mapsUrl } from '@/features/turf/lib/turf';
import { money } from '@/features/vendor/lib/pod';
import { useVisit } from '@/hooks/use-visit';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { Feedback } from '@/lib/haptics';
import { storeApi } from '@/services/store-service';
import type { Diet, StoreDetail, StoreModule } from '@/types/store';
import { CartBar, useStoreCart } from '../components/CartBar';
import { MethodPicker } from '../components/MethodPicker';
import { ProductGrid } from '../components/ProductGrid';
import { useGroceryCategories } from '../hooks/use-store-rules';
import { DIET_CHIPS } from '../lib/about';
import { cutoffText, deliveryTimesText } from '../lib/grocery';
import { STORE_WORDS } from '../lib/module';
import { areaText, deliveryFeeText, storeTypeLabel } from '../lib/store';
import { useMethod } from '../stores/method-store';

/** Waits this long after the last keystroke before searching the store. */
const SEARCH_DELAY_MS = 350;

function StoreView({ store, module }: { store: StoreDetail; module: StoreModule }) {
  useVisit(store.id);
  const words = STORE_WORDS[module];
  const categories = useGroceryCategories(module === 'grocery');
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [aisle, setAisle] = useState('all');
  const [diet, setDiet] = useState<Diet | 'all'>('all');
  const [method, setMethod] = useMethod(store.id, store.setup);
  const food = module === 'grocery' || ['bakery', 'grocery', 'general_store'].includes(store.type);
  useEffect(() => {
    const t = setTimeout(() => setQ(text.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(t);
  }, [text]);
  const { setup, grocery } = store;
  const cart = useStoreCart(module, store.id);
  const times = grocery && setup.delivery ? deliveryTimesText(grocery) : null;
  const call = () => {
    if (!store.phone) return;
    Feedback.tap();
    void Linking.openURL(`tel:${store.phone}`);
  };

  return (
    <ScreenContainer title={words.Place} footer={cart ? <CartBar cart={cart} module={module} /> : undefined}>
      <PhotoStrip photos={store.photos.map((p) => ({ ...p, id: p.url }))} name={store.name} dimmed={!store.open} />
      <View style={styles.head}>
        <View style={styles.headText}>
          <Text style={styles.title}>{store.name}</Text>
          <Text style={styles.muted}>{`${storeTypeLabel(store.type, module)} · ${ratingLine(store.rating)}`}</Text>
        </View>
        <Badge label={store.open ? 'Open' : 'Closed'} tone={store.open ? 'success' : 'neutral'} />
      </View>
      {!store.canOrder && store.whyNot ? <Notice tone="warning" text={store.whyNot} /> : null}

      <Facts>
        <Fact icon="location-outline" title={store.address} detail={store.area ? `${store.area}, ${store.city}` : store.city} />
        {setup.delivery ? <Fact icon="bicycle-outline" title={deliveryFeeText(setup.deliveryFee)} detail={areaText(setup, store.city)} /> : null}
        {times && grocery ? <Fact icon="time-outline" title={times.title} detail={[times.detail, grocery.slots ? cutoffText(grocery.cutoffMinutes) : null].filter(Boolean).join('. ') || null} /> : null}
        {setup.pickup ? <Fact icon="walk-outline" title={`Pick up from the ${words.place}`} detail="No delivery fee" /> : null}
        {setup.minOrder ? <Fact icon="cart-outline" title={`Minimum order ${money(setup.minOrder)}`} /> : null}
        <Fact icon="return-down-back-outline" title={store.returnDays ? `Returns within ${store.returnDays} day${store.returnDays === 1 ? '' : 's'}` : 'No returns'} detail={store.returnRule} />
      </Facts>
      <View style={styles.links}>
        <TextLink label="Get directions" onPress={() => Linking.openURL(mapsUrl({ address: store.address, city: store.city, point: store.point }))} />
        {store.phone ? <TextLink label={`Call the ${words.place}`} onPress={call} /> : null}
      </View>
      {setup.notes ? <Notice text={setup.notes} /> : null}

      {setup.delivery && setup.pickup ? <MethodPicker store={store} method={method} onChange={setMethod} place={words.place} /> : null}

      <Section title={store.products ? `Products · ${store.products}` : 'Products'} />
      <InputField
        value={text}
        onChangeText={setText}
        placeholder={`Search ${store.name}`}
        autoCorrect={false}
        returnKeyType="search"
        accessibilityLabel={`Search this ${words.place}'s products`}
      />
      {categories?.length ? <ChoiceChips options={[{ key: 'all', label: 'All' }, ...categories]} value={aisle} onChange={setAisle} secondary /> : null}
      {food && store.products ? <ChoiceChips options={DIET_CHIPS} value={diet} onChange={setDiet} secondary /> : null}
      <ProductGrid
        key={`${q}|${aisle}|${diet}`}
        module={module}
        query={{ shop: store.id, ...(q ? { q } : {}), ...(aisle !== 'all' ? { category: aisle } : {}), ...(diet !== 'all' ? { diet } : {}) }}
        searching={!!q}
      />

      {store.description ? (
        <>
          <Section title="About" />
          <Text style={styles.description}>{store.description}</Text>
        </>
      ) : null}
    </ScreenContainer>
  );
}

/** One local shop or grocery store: photos, where it is, delivery and pickup, slots, minimum order, the return rule, then its products. */
export function StoreScreen({ module = 'shop' }: { module?: StoreModule }) {
  const token = useAuthToken();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading, error, reload } = useAsyncResource(() => storeApi(module).get(token, id), id);
  useRefetchOnFocus(useCallback(() => reload(), [reload]));

  return data ? (
    <StoreView store={data} module={module} />
  ) : (
    <ScreenContainer title={STORE_WORDS[module].Place}>
      <AsyncBoundary loading={loading} error={error} hasData={false} onRetry={reload} skeletonRows={5}>
        {null}
      </AsyncBoundary>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.three, marginTop: Spacing.two },
  headText: { flex: 1, gap: Spacing.one },
  title: { ...Typography.title, color: Brand.text },
  muted: { ...Typography.caption, fontSize: 14, color: Brand.textMuted },
  links: { flexDirection: 'row', gap: Spacing.four },
  description: { ...Typography.body, lineHeight: 24, color: Brand.textMuted },
});
