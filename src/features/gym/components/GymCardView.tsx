import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Badge } from '@/components/ui/Badge';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { ShopCover } from '@/features/pod/components/ShopCover';
import { Feedback } from '@/lib/haptics';
import type { GymCard } from '@/types/gym';
import { FACILITY, distanceText, priceFromText } from '../lib/gym';

/** Facilities shown on a card; the gym's page lists them all. */
const CARD_FACILITIES = 3;

/** A gym on Discover: the photo, then the name, where, a few facilities and the lowest price a month. */
export function GymCardView({ gym, onPress }: { gym: GymCard; onPress: () => void }) {
  const { width } = useWindowDimensions();
  const price = priceFromText(gym);
  const where = gym.distanceKm !== null ? `${gym.city} · ${distanceText(gym.distanceKm)}` : gym.city;
  const free = gym.trial?.price === 0 && (gym.monthlyFrom !== null || gym.dayPass !== null);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[gym.name, gym.womenOnly ? 'Women only' : null, where, price, free ? 'Free trial' : null].filter(Boolean).join(', ')}
      onPress={() => {
        Feedback.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <ShopCover photo={gym.photo ? { ...gym.photo, smaller: [] } : null} name={gym.name} width={width} style={styles.cover} />
      <View style={styles.body}>
        <View style={styles.titleRow}>
          <Text style={styles.title} numberOfLines={2}>
            {gym.name}
          </Text>
          {gym.womenOnly ? <Badge label="Women only" tone="accent" /> : null}
        </View>
        <View style={styles.facts}>
          <View style={styles.fact}>
            <Ionicons name="location-outline" size={14} color={Brand.textMuted} />
            <Text style={styles.factText} numberOfLines={1}>
              {where}
            </Text>
          </View>
          <Text style={styles.price}>{price}</Text>
        </View>
        {gym.facilities.length || free ? (
          <View style={styles.facilities}>
            {free ? <Text style={styles.trial}>Free trial</Text> : null}
            {gym.facilities.slice(0, CARD_FACILITIES).map((f) => (
              <View key={f.key} style={styles.fact}>
                <Ionicons name={FACILITY[f.key]?.icon ?? 'ellipse-outline'} size={13} color={Brand.textFaint} />
                <Text style={styles.facility}>{f.name}</Text>
              </View>
            ))}
            {gym.facilities.length > CARD_FACILITIES ? <Text style={styles.facility}>{`+${gym.facilities.length - CARD_FACILITIES} more`}</Text> : null}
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
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.two },
  title: { ...Typography.heading, fontSize: 17, lineHeight: 23, color: Brand.text, flex: 1 },
  facts: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, marginTop: Spacing.one },
  fact: { flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 },
  factText: { ...Typography.caption, fontSize: 12, color: Brand.textMuted },
  price: { ...Typography.bodyStrong, fontSize: 14, color: Brand.primarySoft, marginLeft: 'auto' },
  facilities: { flexDirection: 'row', flexWrap: 'wrap', columnGap: Spacing.three, rowGap: 4, marginTop: Spacing.one },
  facility: { ...Typography.caption, fontSize: 12, color: Brand.textFaint },
  trial: { ...Typography.caption, fontSize: 12, color: Brand.success, fontFamily: Typography.bodyStrong.fontFamily },
});
