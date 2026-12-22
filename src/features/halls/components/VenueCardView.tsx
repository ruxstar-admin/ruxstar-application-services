import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { ShopCover } from '@/features/pod/components/ShopCover';
import { plural } from '@/features/stays/lib/stays';
import { Feedback } from '@/lib/haptics';
import type { VenueCard } from '@/types/halls';
import { AMENITY, guestsUpTo, priceFromText } from '../lib/halls';

/** Amenities shown on a card; the venue's page lists them all. */
const CARD_AMENITIES = 3;

/** A venue on Discover: the photo, then the name, where, how many guests and halls, a few amenities and the lowest price. */
export function VenueCardView({ venue, onPress }: { venue: VenueCard; onPress: () => void }) {
  const { width } = useWindowDimensions();
  const price = priceFromText(venue.priceFrom);
  const guests = guestsUpTo(venue.capacity);
  const halls = plural(venue.halls, 'hall');

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[venue.name, venue.city, guests, halls, price].join(', ')}
      onPress={() => {
        Feedback.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <ShopCover photo={venue.photo ? { ...venue.photo, smaller: [] } : null} name={venue.name} width={width} style={styles.cover} dimmed={!venue.halls} />
      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={2}>
          {venue.name}
        </Text>
        <Text style={styles.meta} numberOfLines={1}>
          {`${guests} · ${halls}`}
        </Text>
        <View style={styles.facts}>
          <View style={styles.fact}>
            <Ionicons name="location-outline" size={14} color={Brand.textMuted} />
            <Text style={styles.factText} numberOfLines={1}>
              {venue.city}
            </Text>
          </View>
          <Text style={styles.price}>{price}</Text>
        </View>
        {venue.amenities.length ? (
          <View style={styles.amenities}>
            {venue.amenities.slice(0, CARD_AMENITIES).map((a) => (
              <View key={a} style={styles.fact}>
                <Ionicons name={AMENITY[a].icon} size={13} color={Brand.textFaint} />
                <Text style={styles.amenity}>{AMENITY[a].label}</Text>
              </View>
            ))}
            {venue.amenities.length > CARD_AMENITIES ? <Text style={styles.amenity}>{`+${venue.amenities.length - CARD_AMENITIES} more`}</Text> : null}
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
