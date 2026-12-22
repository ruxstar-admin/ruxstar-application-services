import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { Feedback } from '@/lib/haptics';
import type { ProductCard } from '@/types/store';
import { priceSpoken } from '../lib/store';
import { PriceTag } from './PriceTag';

/** A product in a store's grid: a square photo, the title, price with the MRP struck, Sold out, and Fresh for perishable groceries. */
export function ProductTile({ product, width, store, onPress }: { product: ProductCard; width: number; store?: string; onPress: () => void }) {
  const fresh = !!product.grocery?.perishable;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[product.title, store, priceSpoken(product.priceFrom, product.mrpFrom), fresh ? 'Fresh, no returns' : null, product.inStock ? null : 'Sold out']
        .filter(Boolean)
        .join(', ')}
      onPress={() => {
        Feedback.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.card, { width }, pressed && styles.pressed]}
    >
      <View style={[styles.photo, { height: width }]}>
        {product.photo ? (
          <Image source={{ uri: product.photo.url }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} recyclingKey={product.photo.url} />
        ) : (
          <Ionicons name={product.grocery ? 'basket-outline' : 'bag-handle-outline'} size={36} color={Brand.textFaint} />
        )}
        {!product.inStock ? (
          <View style={styles.tag}>
            <Text style={styles.tagText}>Sold out</Text>
          </View>
        ) : fresh ? (
          <View style={[styles.tag, styles.fresh]}>
            <Ionicons name="leaf-outline" size={11} color={Brand.success} />
            <Text style={styles.tagText}>Fresh</Text>
          </View>
        ) : null}
      </View>
      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={2}>
          {product.title}
        </Text>
        {store ? (
          <Text style={styles.store} numberOfLines={1}>
            {store}
          </Text>
        ) : null}
        <PriceTag price={product.priceFrom} mrp={product.mrpFrom} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: Radius.lg, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border, overflow: 'hidden' },
  pressed: { opacity: 0.85 },
  photo: { width: '100%', alignItems: 'center', justifyContent: 'center', backgroundColor: Brand.surfaceAlt },
  tag: { position: 'absolute', left: Spacing.two, bottom: Spacing.two, paddingHorizontal: Spacing.two, paddingVertical: 3, borderRadius: Radius.pill, backgroundColor: Brand.bg },
  fresh: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  tagText: { ...Typography.caption, fontSize: 12, color: Brand.text },
  body: { padding: Spacing.two, gap: 4 },
  title: { ...Typography.body, fontSize: 14, lineHeight: 19, color: Brand.text, minHeight: 38 },
  store: { ...Typography.caption, fontSize: 12, color: Brand.textMuted },
});
