import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { ShopCover } from '@/features/pod/components/ShopCover';
import { plural } from '@/features/stays/lib/stays';
import { Feedback } from '@/lib/haptics';
import type { PlaceCard } from '@/types/appointments';
import { AMENITY, AUDIENCE, WORDS, priceFromText } from '../lib/appointments';

/** Amenities shown on a card; the place's page lists them all. */
const CARD_AMENITIES = 3;

/** A salon or clinic on Discover: the photo, then the name, what it does, where, a few amenities and the lowest price. */
export function PlaceCardView({ place, onPress }: { place: PlaceCard; onPress: () => void }) {
  const { width } = useWindowDimensions();
  const words = WORDS[place.module];
  const kinds = [place.audience ? AUDIENCE[place.audience] : null, place.categories.map((c) => c.name).join(', ')].filter(Boolean).join(' · ');
  const price = priceFromText(place.priceFrom);
  const staff = plural(place.staff, words.staff);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[place.name, kinds, place.city, staff, price].filter(Boolean).join(', ')}
      onPress={() => {
        Feedback.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <ShopCover photo={place.photo ? { ...place.photo, smaller: [] } : null} name={place.name} width={width} style={styles.cover} dimmed={!place.services} />
      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={2}>
          {place.name}
        </Text>
        {kinds ? (
          <Text style={styles.meta} numberOfLines={1}>
            {kinds}
          </Text>
        ) : null}
        <View style={styles.facts}>
          <View style={styles.fact}>
            <Ionicons name="location-outline" size={14} color={Brand.textMuted} />
            <Text style={styles.factText} numberOfLines={1}>
              {`${place.city} · ${staff}`}
            </Text>
          </View>
          <Text style={styles.price}>{price}</Text>
        </View>
        {place.amenities.length ? (
          <View style={styles.amenities}>
            {place.amenities.slice(0, CARD_AMENITIES).map((a) => (
              <View key={a} style={styles.fact}>
                <Ionicons name={AMENITY[a].icon} size={13} color={Brand.textFaint} />
                <Text style={styles.amenity}>{AMENITY[a].label}</Text>
              </View>
            ))}
            {place.amenities.length > CARD_AMENITIES ? <Text style={styles.amenity}>{`+${place.amenities.length - CARD_AMENITIES} more`}</Text> : null}
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: Radius.lg, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border, overflow: 'hidden' },
  pressed: { opacity: 0.85, transform: [{ scale: 0.99 }] },
  cover: { width: '100%', aspectRatio: 16 / 9 },
  body: { padding: Spacing.three, gap: Spacing.one },
  title: { ...Typography.heading, fontSize: 17, lineHeight: 23, color: Brand.text },
  meta: { ...Typography.caption, color: Brand.textMuted },
  facts: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, marginTop: Spacing.one },
  fact: { flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 },
  factText: { ...Typography.caption, fontSize: 12, color: Brand.textMuted },
  price: { ...Typography.bodyStrong, fontSize: 14, color: Brand.primarySoft, marginLeft: 'auto' },
  amenities: { flexDirection: 'row', flexWrap: 'wrap', columnGap: Spacing.three, rowGap: 4, marginTop: Spacing.one },
  amenity: { ...Typography.caption, fontSize: 12, color: Brand.textFaint },
});
