import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { FilterButton, OptionSheet } from '@/components/ui/Dropdown';
import { Stepper } from '@/components/ui/Stepper';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { money } from '@/features/vendor/lib/pod';
import { Feedback } from '@/lib/haptics';
import type { ProductCard, ProductChoice, StoreModule } from '@/types/store';
import { useCartLimits } from '../hooks/use-store-rules';
import { addToCart, lineMax, setQuantity, type CartLine } from '../lib/cart';
import { STORE_WORDS } from '../lib/module';
import { useCart } from '../stores/cart-store';

const choiceText = (c: ProductChoice) => c.options.map((o) => o.value).join(' · ');

/** Picks a size or pack and adds it without opening the product; once it's in the cart, its quantity. */
export function QuickAdd({ product, module }: { product: ProductCard; module: StoreModule }) {
  const choices = product.choices ?? [];
  const rules = useCartLimits(module);
  const { cart, setCart } = useCart(module);
  const [picked, setPicked] = useState(() => (choices.find((c) => c.stock > 0) ?? choices[0])?.variantId ?? '');
  const [open, setOpen] = useState(false);
  const [asking, setAsking] = useState(false);
  const [full, setFull] = useState<string | null>(null);
  const choice = choices.find((c) => c.variantId === picked) ?? choices[0];
  if (!choice || !product.inStock) return null;
  const place = STORE_WORDS[module].place;
  const inCart = cart?.store.id === product.business.id ? cart.lines.find((l) => l.variantId === choice.variantId) : undefined;

  const add = (replace: boolean) => {
    const line: CartLine = {
      productId: product.id,
      variantId: choice.variantId,
      title: product.title,
      options: choice.options,
      photoUrl: product.photo?.url ?? null,
      price: choice.price,
      mrp: choice.mrp,
      stock: choice.stock,
      quantity: 1,
    };
    const result = addToCart(cart, { id: product.business.id, name: product.business.name }, line, rules, replace);
    if ('problem' in result) {
      if (result.problem === 'other_store') return setAsking(true);
      Feedback.error();
      return setFull(`An order can have up to ${result.max} different items.`);
    }
    Feedback.success();
    setCart(result.cart);
    setAsking(false);
    setFull(null);
  };

  return (
    <View style={styles.wrap}>
      {choices.length > 1 ? (
        <FilterButton label={`${choiceText(choice)} · ${choice.stock > 0 ? money(choice.price) : 'Sold out'}`} active={false} onPress={() => setOpen(true)} />
      ) : choice.options.length ? (
        <Text style={styles.one}>{choiceText(choice)}</Text>
      ) : null}
      {inCart ? (
        <Stepper
          value={inCart.quantity}
          min={0}
          max={Math.max(inCart.quantity, lineMax(inCart, rules))}
          onChange={(n) => cart && setCart(setQuantity(cart, choice.variantId, n, rules))}
          label={`${product.title} in your cart`}
        />
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={choice.stock > 0 ? `Add ${product.title} to cart` : `${product.title}, sold out`}
          accessibilityState={{ disabled: choice.stock <= 0 }}
          disabled={choice.stock <= 0}
          onPress={() => add(false)}
          style={({ pressed }) => [styles.add, (pressed || choice.stock <= 0) && styles.dim]}
        >
          <Text style={styles.addText}>{choice.stock > 0 ? 'Add' : 'Sold out'}</Text>
        </Pressable>
      )}
      {full ? <Text style={styles.warn}>{full}</Text> : null}
      <OptionSheet
        visible={open}
        title={product.title}
        options={choices.map((c) => ({ key: c.variantId, label: `${choiceText(c)} · ${c.stock > 0 ? money(c.price) : 'Sold out'}` }))}
        value={choice.variantId}
        onPick={setPicked}
        onClose={() => setOpen(false)}
      />
      <ConfirmSheet
        visible={asking}
        title="Start a new cart?"
        message={`Your cart has items from ${cart?.store.name ?? `another ${place}`}. An order is from one ${place}, so adding this clears them.`}
        confirmLabel="Clear cart and add"
        onConfirm={() => add(true)}
        onCancel={() => setAsking(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.two, padding: Spacing.two, paddingTop: 0, marginTop: 'auto' },
  add: { minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: Radius.md, borderWidth: 1, borderColor: Brand.primary },
  addText: { ...Typography.bodyStrong, fontSize: 15, color: Brand.text },
  dim: { opacity: 0.5 },
  one: { ...Typography.caption, color: Brand.textMuted },
  warn: { ...Typography.caption, color: Brand.warning },
});
