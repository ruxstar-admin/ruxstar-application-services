import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { Stepper } from '@/components/ui/Stepper';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { Fact, Facts, Notice, Section } from '@/features/coaching/components/Parts';
import { ShopCover } from '@/features/pod/components/ShopCover';
import { ListingReviews } from '@/features/reviews/components/ListingReviews';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { Feedback } from '@/lib/haptics';
import { money } from '@/features/vendor/lib/pod';
import { storeApi } from '@/services/store-service';
import type { ProductDetail, StoreModule } from '@/types/store';
import { DietMark } from '../components/DietMark';
import { PriceTag } from '../components/PriceTag';
import { VariantPicker } from '../components/VariantPicker';
import { useCartLimits, useGroceryCategories } from '../hooks/use-store-rules';
import { addToCart, cartCount, lineMax, type CartLine } from '../lib/cart';
import { categoryLabel } from '../lib/grocery';
import { STORE_PATHS, STORE_WORDS } from '../lib/module';
import { methodsText } from '../lib/store';
import { firstPick, namedValues, stockLine, variantFor } from '../lib/variants';
import { useCart } from '../stores/cart-store';

function ProductView({ product, module }: { product: ProductDetail; module: StoreModule }) {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const rules = useCartLimits(module);
  const { cart, setCart } = useCart(module);
  const categories = useGroceryCategories(!!product.grocery);
  const words = STORE_WORDS[module];
  const [picked, setPicked] = useState(() => firstPick(product));
  const [quantity, setQuantity] = useState(1);
  const [asking, setAsking] = useState(false);
  const [note, setNote] = useState<{ tone: 'success' | 'warning'; text: string } | null>(null);

  const store = { id: product.business.id, name: product.business.name };
  const variant = variantFor(product, picked);
  const stock = variant?.stock ?? 0;
  const inCart = cart?.lines.find((l) => l.variantId === variant?.id)?.quantity ?? 0;
  const max = Math.max(0, lineMax({ stock }, rules) - inCart);
  const live = product.status === 'live';
  const canAdd = live && product.canOrder && !!variant && max > 0;
  const shown = Math.min(quantity, Math.max(1, max));
  const fromHere = cart?.store.id === store.id ? cartCount(cart) : 0;

  const add = (replace: boolean) => {
    if (!variant) return;
    const line: CartLine = {
      productId: product.id,
      variantId: variant.id,
      title: product.title,
      options: namedValues(product.options, variant.values),
      photoUrl: product.photo?.url ?? null,
      price: variant.price,
      mrp: variant.mrp,
      stock: variant.stock,
      quantity: shown,
    };
    const result = addToCart(cart, store, line, rules, replace);
    if ('problem' in result) {
      if (result.problem === 'other_store') {
        setAsking(true);
        return;
      }
      Feedback.error();
      setNote({ tone: 'warning', text: `An order can have up to ${result.max} different items. Check out this cart first.` });
      return;
    }
    Feedback.success();
    setCart(result.cart);
    setAsking(false);
    setQuantity(1);
    setNote(result.capped ? { tone: 'warning', text: `Added as many as the ${words.place} has. Your cart has all that are left.` } : { tone: 'success', text: 'Added to your cart.' });
  };

  const buttonLabel = !live
    ? 'Not for sale'
    : !product.canOrder
      ? (product.whyNot ?? 'Not taking orders')
      : !variant
        ? 'Pick an option'
        : stock <= 0
          ? 'Sold out'
          : max <= 0
            ? 'All of these are in your cart'
            : 'Add to cart';

  const footer = (
    <>
      <PrimaryButton label={buttonLabel} onPress={() => add(false)} disabled={!canAdd} />
      {fromHere ? <PrimaryButton label={`View cart (${fromHere})`} variant="outline" onPress={() => router.push(STORE_PATHS[module].cart)} /> : null}
    </>
  );

  return (
    <ScreenContainer title="Product" footer={footer}>
      {(product.photos?.length ?? 0) > 1 ? (
        <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} contentContainerStyle={styles.photos}>
          {product.photos!.map((ph) => (
            <ShopCover key={ph.id} photo={{ ...ph, smaller: [] }} name={product.title} width={width - Spacing.three * 2} style={[styles.photo, { width: (width - Spacing.three * 2) * 0.88 }]} dimmed={!canAdd} />
          ))}
        </ScrollView>
      ) : (
        <ShopCover photo={product.photo ? { ...product.photo, smaller: [] } : null} name={product.title} width={width - Spacing.three * 2} style={styles.photo} dimmed={!canAdd} />
      )}
      <View style={styles.head}>
        <Text style={styles.title}>{product.title}</Text>
        <TextLink label={`From ${product.business.name}`} onPress={() => router.push({ pathname: STORE_PATHS[module].store, params: { id: store.id } })} />
        {product.diet ? <DietMark diet={product.diet} word /> : null}
      </View>
      {product.status === 'removed' ? <Notice tone="error" text="Ruxstar took this product down. It isn’t for sale." /> : null}
      {product.status === 'hidden' ? <Notice tone="warning" text={`The ${words.place} took this off sale for now.`} /> : null}
      {live && !product.canOrder && product.whyNot ? <Notice tone="warning" text={product.whyNot} /> : null}

      {variant ? <PriceTag price={variant.price} mrp={variant.mrp} big unit={product.unit} /> : <PriceTag price={product.priceFrom} mrp={product.mrpFrom} from big unit={product.unit} />}
      {variant?.perUnit ? <Text style={styles.muted}>{`${money(variant.perUnit.amount)} / ${variant.perUnit.per}`}</Text> : null}
      {variant && stockLine(stock) ? <Text style={[styles.stock, stock <= 0 && styles.soldOut]}>{stockLine(stock)}</Text> : null}
      {product.options.length && !variant ? <Text style={styles.muted}>{`The ${words.place} doesn’t sell this combination. Pick another.`}</Text> : null}

      {product.options.length ? <VariantPicker product={product} picked={picked} onPick={setPicked} /> : null}

      {canAdd ? (
        <View style={styles.quantity}>
          <Text style={styles.label}>How many</Text>
          <Stepper value={shown} min={1} max={max} onChange={setQuantity} label="Quantity" />
        </View>
      ) : null}
      {inCart ? <Text style={styles.muted}>{`${inCart} of these already in your cart.`}</Text> : null}
      {note ? <Notice tone={note.tone} text={note.text} /> : null}

      <Facts>
        {product.grocery ? <Fact icon="basket-outline" title={categoryLabel(categories, product.grocery.category)} /> : null}
        <Fact icon="bicycle-outline" title={methodsText(product)} />
        {product.grocery?.perishable ? (
          <Fact icon="leaf-outline" title="Fresh and perishable" detail="Can’t be returned. Tell the store at the door if something isn’t right." />
        ) : (
          <Fact icon="return-down-back-outline" title={product.returnRule} />
        )}
      </Facts>

      {product.description ? (
        <>
          <Section title="About this product" />
          <Text style={styles.description}>{product.description}</Text>
        </>
      ) : null}

      {product.ingredients?.length ? (
        <>
          <Section title="Ingredients" />
          <Text style={styles.description}>{product.ingredients.join(', ')}</Text>
        </>
      ) : null}
      {product.specs?.length ? (
        <>
          <Section title="Details" />
          {product.specs.map((s) => (
            <View key={s.name} style={styles.spec}>
              <Text style={styles.muted}>{s.name}</Text>
              <Text style={styles.specValue}>{s.value}</Text>
            </View>
          ))}
        </>
      ) : null}
      {product.disclaimer ? (
        <>
          <Section title="Disclaimer" />
          <Text style={styles.muted}>{product.disclaimer}</Text>
        </>
      ) : null}

      <ListingReviews module={module} listing={{ type: 'product', id: product.id }} business={product.business.name} rating={product.rating} />

      <ConfirmSheet
        visible={asking}
        title="Start a new cart?"
        message={`Your cart has items from ${cart?.store.name ?? `another ${words.place}`}. An order is from one ${words.place}, so adding this clears them.`}
        confirmLabel="Clear cart and add"
        onConfirm={() => add(true)}
        onCancel={() => setAsking(false)}
      />
    </ScreenContainer>
  );
}

/** One product: its photo, price with the MRP struck through, the option or pack picker, stock, and Add to cart. */
export function ProductScreen({ module = 'shop' }: { module?: StoreModule }) {
  const token = useAuthToken();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading, error, reload } = useAsyncResource(() => storeApi(module).product(token, id), id);
  useRefetchOnFocus(useCallback(() => reload(), [reload]));

  return data ? (
    <ProductView key={data.id} product={data} module={module} />
  ) : (
    <ScreenContainer title="Product">
      <AsyncBoundary loading={loading} error={error} hasData={false} onRetry={reload} skeletonRows={5}>
        {null}
      </AsyncBoundary>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  photo: { width: '100%', aspectRatio: 1, borderRadius: Radius.lg, overflow: 'hidden' },
  photos: { gap: Spacing.two },
  spec: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.three, paddingVertical: Spacing.one },
  specValue: { ...Typography.body, fontSize: 14, color: Brand.text, flexShrink: 1, textAlign: 'right' },
  head: { gap: Spacing.one, marginTop: Spacing.two },
  title: { ...Typography.title, color: Brand.text },
  muted: { ...Typography.caption, fontSize: 14, color: Brand.textMuted },
  stock: { ...Typography.bodyStrong, color: Brand.warning },
  soldOut: { color: Brand.error },
  quantity: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 },
  label: { ...Typography.bodyStrong, color: Brand.text },
  description: { ...Typography.body, lineHeight: 24, color: Brand.textMuted },
});
