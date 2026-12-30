import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { EmptyState } from '@/components/ui/EmptyState';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { Card, Divider, Notice, PriceLine } from '@/features/coaching/components/Parts';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { Feedback } from '@/lib/haptics';
import { storeApi } from '@/services/store-service';
import type { StoreModule } from '@/types/store';
import { CartLines } from '../components/CartLines';
import { MethodPicker } from '../components/MethodPicker';
import { useCartLimits } from '../hooks/use-store-rules';
import { cartCount, cartTotals, lineMax, removeLine, setQuantity } from '../lib/cart';
import { minOrderGap, minOrderText } from '../lib/grocery';
import { STORE_PATHS, STORE_WORDS } from '../lib/module';
import { useCart } from '../stores/cart-store';
import { useMethod } from '../stores/method-store';

const EMPTY: Record<StoreModule, { message: string; action: string }> = {
  shop: { message: 'Find a local shop and add what you need. An order is from one shop.', action: 'Find shops' },
  grocery: { message: 'Find a grocery store and add what you need. An order is from one store.', action: 'Find grocery stores' },
};

/** The cart on this phone: one store's items, quantities and what they come to. Checkout prices them again. */
export function CartScreen({ module = 'shop' }: { module?: StoreModule }) {
  const router = useRouter();
  const token = useAuthToken();
  const rules = useCartLimits(module);
  const { cart, setCart } = useCart(module);
  const [clearing, setClearing] = useState(false);
  const storeId = cart?.store.id;
  const store = useAsyncResource(() => (storeId ? storeApi(module).get(token, storeId) : Promise.resolve(null)), storeId ?? '');
  const [method, setMethod] = useMethod(storeId ?? '', store.data?.setup);

  if (!cart || !cart.lines.length) {
    return (
      <ScreenContainer title="Your cart">
        <EmptyState
          icon={STORE_WORDS[module].icon}
          title="Your cart is empty"
          message={EMPTY[module].message}
          actionLabel={EMPTY[module].action}
          onAction={() => router.replace({ pathname: '/(customer)/(tabs)/discover', params: { category: module } })}
        />
      </ScreenContainer>
    );
  }

  const totals = cartTotals(cart.lines);
  const n = cartCount(cart);
  const minOrder = module === 'grocery' ? (store.data?.setup.minOrder ?? 0) : 0;
  const footer = (
    <>
      <PrimaryButton label="Checkout" onPress={() => router.push(STORE_PATHS[module].checkout)} />
      <PrimaryButton label="Keep shopping" variant="outline" onPress={() => router.push({ pathname: STORE_PATHS[module].store, params: { id: cart.store.id } })} />
    </>
  );

  return (
    <ScreenContainer title="Your cart" footer={footer}>
      <View style={styles.head}>
        <Text style={styles.muted}>{`From ${cart.store.name}`}</Text>
        <TextLink label="Clear cart" muted onPress={() => setClearing(true)} />
      </View>

      <CartLines
        lines={cart.lines}
        maxOf={(l) => lineMax(l, rules)}
        onQuantity={(variantId, q) => setCart(setQuantity(cart, variantId, q, rules))}
        onRemove={(variantId) => {
          Feedback.tap();
          setCart(removeLine(cart, variantId));
        }}
      />

      {store.data && store.data.id === cart.store.id ? <MethodPicker store={store.data} method={method} onChange={setMethod} place={STORE_WORDS[module].place} /> : null}

      <Card>
        {totals.saved > 0 ? <PriceLine label="MRP" amount={totals.mrp} /> : null}
        {totals.saved > 0 ? <PriceLine label="You save" amount={totals.saved} minus /> : null}
        {totals.saved > 0 ? <Divider /> : null}
        <PriceLine label={`Items (${n} item${n === 1 ? '' : 's'})`} amount={totals.items} strong />
      </Card>
      {minOrderGap(totals.items, minOrder) ? <Notice tone="warning" text={minOrderText(cart.store.name, totals.items, minOrder)} /> : null}
      <Text style={styles.small}>
        {method === 'pickup'
          ? 'No delivery fee: you collect it. Other fees and offers are added at checkout, where prices and stock are checked again.'
          : 'Delivery, fees and offers are added at checkout, where prices and stock are checked again.'}
      </Text>

      <ConfirmSheet
        visible={clearing}
        title="Clear your cart?"
        message={`This removes everything from ${cart.store.name} in your cart.`}
        confirmLabel="Clear cart"
        onConfirm={() => {
          Feedback.tap();
          setClearing(false);
          setCart(null);
        }}
        onCancel={() => setClearing(false)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.three },
  muted: { ...Typography.body, color: Brand.textMuted, flex: 1 },
  small: { ...Typography.caption, color: Brand.textMuted },
});
