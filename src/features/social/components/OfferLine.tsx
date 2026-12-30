import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { FilterButton, OptionSheet } from '@/components/ui/Dropdown';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { Stepper } from '@/components/ui/Stepper';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { ratingShort } from '@/features/reviews/lib/review';
import { PriceTag } from '@/features/store/components/PriceTag';
import { QuickAdd } from '@/features/store/components/QuickAdd';
import { useCartLimits } from '@/features/store/hooks/use-store-rules';
import { buyNow, lineMax, type CartLine } from '@/features/store/lib/cart';
import { STORE_PATHS, STORE_WORDS } from '@/features/store/lib/module';
import { useCart } from '@/features/store/stores/cart-store';
import { money } from '@/features/vendor/lib/pod';
import { useAuthToken } from '@/hooks/use-auth-token';
import { Feedback } from '@/lib/haptics';
import type { Offer, Post, PostOffer } from '@/types/social';
import type { ProductCard, StoreModule } from '@/types/store';
import { listingOf } from '../lib/listing';
import { OFFER_ACTION, offerHref, offerPrice } from '../lib/offer';
import { countPosts } from '../lib/seen';

/** Straight to checkout with this product: one tap when there's nothing to choose, else its size and how many first. */
function BuyNow({ product, module, onOpen }: { product: ProductCard; module: StoreModule; onOpen: () => void }) {
  const router = useRouter();
  const choices = product.choices ?? [];
  const rules = useCartLimits(module);
  const { cart, setCart } = useCart(module);
  const [picked, setPicked] = useState(() => (choices.find((c) => c.stock > 0) ?? choices[0])?.variantId ?? '');
  const [quantity, setQuantity] = useState(1);
  const [open, setOpen] = useState(false);
  const [asking, setAsking] = useState(false);
  const [full, setFull] = useState<string | null>(null);
  const choice = choices.find((c) => c.variantId === picked) ?? choices[0];
  if (!choice) return null;
  const many = choices.length > 1;
  const max = Math.max(1, lineMax(choice, rules));
  const count = Math.min(quantity, max);
  const text = choice.options.map((o) => o.value).join(' · ');
  const place = STORE_WORDS[module].place;

  const buy = (replace: boolean) => {
    onOpen();
    const line: CartLine = {
      productId: product.id,
      variantId: choice.variantId,
      title: product.title,
      options: choice.options,
      photoUrl: product.photo?.url ?? null,
      price: choice.price,
      mrp: choice.mrp,
      stock: choice.stock,
      quantity: count,
    };
    const result = buyNow(cart, { id: product.business.id, name: product.business.name }, line, rules, replace);
    if ('problem' in result) {
      if (result.problem === 'other_store') return setAsking(true);
      Feedback.error();
      return setFull(`An order can have up to ${result.max} different items.`);
    }
    Feedback.success();
    setCart(result.cart);
    setAsking(false);
    setFull(null);
    router.push(STORE_PATHS[module].checkout);
  };

  return (
    <View style={styles.buy}>
      {many ? (
        <View style={styles.row}>
          <FilterButton label={`${text} · ${choice.stock > 0 ? money(choice.price) : 'Sold out'}`} active={false} onPress={() => setOpen(true)} />
          <Stepper value={count} min={1} max={max} onChange={setQuantity} label={`How many of ${product.title}`} />
        </View>
      ) : null}
      <PrimaryButton label={many ? `Buy now · ${money(choice.price * count)}` : OFFER_ACTION.buy} disabled={choice.stock <= 0} onPress={() => buy(false)} />
      {full ? <Text style={styles.why}>{full}</Text> : null}
      <OptionSheet
        visible={open}
        title={product.title}
        options={choices.map((c) => ({ key: c.variantId, label: `${c.options.map((o) => o.value).join(' · ')} · ${c.stock > 0 ? money(c.price) : 'Sold out'}` }))}
        value={choice.variantId}
        onPick={setPicked}
        onClose={() => setOpen(false)}
      />
      <ConfirmSheet
        visible={asking}
        title="Start a new cart?"
        message={`Your cart has items from ${cart?.store.name ?? `another ${place}`}. An order is from one ${place}, so buying this clears them.`}
        confirmLabel="Clear cart and buy"
        onConfirm={() => buy(true)}
        onCancel={() => setAsking(false)}
      />
    </View>
  );
}

/** An item's photo, name, price, rating and why it can't be bought, as on the post. */
export function OfferSummary({ offer, note }: { offer: Offer; note?: string }) {
  const { product } = offer;
  const price = offerPrice(offer);
  return (
    <>
      <View style={styles.photo}>
        {offer.photo ? <Image source={{ uri: offer.photo.url }} style={styles.fill} contentFit="cover" transition={120} /> : <Ionicons name="bag-outline" size={24} color={Brand.textMuted} />}
      </View>
      <View style={styles.text}>
        <Text style={styles.title} numberOfLines={2}>
          {offer.title}
        </Text>
        {product ? (
          <PriceTag price={product.priceFrom} mrp={product.mrpFrom} from={(product.choices?.length ?? 0) > 1} unit={product.unit} />
        ) : price ? (
          <Text style={styles.price}>{price}</Text>
        ) : null}
        {offer.rating.count > 0 ? <Text style={styles.note}>{`★ ${ratingShort(offer.rating)}`}</Text> : null}
        {offer.available ? null : <Text style={styles.why}>{offer.whyNot}</Text>}
        {note ? <Text style={styles.note}>{note}</Text> : null}
      </View>
    </>
  );
}

/** The product or service a business post is about, at today's price and stock, with its one button and Visit shop. */
export function OfferLine({ post, offer }: { post: Post; offer: PostOffer }) {
  const router = useRouter();
  const token = useAuthToken();
  const business = post.business!;
  const { product } = offer;
  const module: StoreModule = product?.grocery ? 'grocery' : 'shop';
  const opened = () => countPosts(token, 'product', [post.id]);
  const visit = () => {
    Feedback.press();
    countPosts(token, 'shop', [post.id]);
    // A business with several pages has no single one, so its owner's Business tab lists them.
    router.push(listingOf(business)?.href ?? { pathname: '/(customer)/user/[id]', params: { id: post.author.id, tab: 'business' } });
  };

  return (
    <View style={styles.card}>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`Open ${offer.title}`}
        style={styles.item}
        onPress={() => {
          opened();
          router.push(offerHref(business.module, offer));
        }}
      >
        <OfferSummary offer={offer} />
      </Pressable>
      {!offer.available ? (
        <PrimaryButton label={OFFER_ACTION[offer.action]} disabled onPress={() => undefined} />
      ) : product && offer.action === 'buy' ? (
        <BuyNow product={product} module={module} onOpen={opened} />
      ) : product && offer.action === 'cart' ? (
        <View style={styles.cart} onTouchStart={opened}>
          <QuickAdd product={product} module={module} />
        </View>
      ) : (
        <PrimaryButton
          label={OFFER_ACTION[offer.action]}
          onPress={() => {
            opened();
            router.push(offerHref(business.module, offer, offer.action));
          }}
        />
      )}
      <PrimaryButton label="Visit shop" variant="outline" onPress={visit} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: Spacing.two, padding: Spacing.three, borderRadius: Radius.md, borderWidth: 1, borderColor: Brand.border, backgroundColor: Brand.surface },
  item: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  photo: { width: 64, height: 64, borderRadius: Radius.md, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: Brand.surfaceAlt },
  fill: { width: '100%', height: '100%' },
  text: { flex: 1, gap: 2 },
  title: { ...Typography.bodyStrong, color: Brand.text },
  price: { ...Typography.caption, color: Brand.text },
  note: { ...Typography.caption, color: Brand.textMuted },
  why: { ...Typography.caption, color: Brand.warning },
  buy: { gap: Spacing.two },
  cart: { marginHorizontal: -Spacing.two, marginBottom: -Spacing.two },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.two },
});
