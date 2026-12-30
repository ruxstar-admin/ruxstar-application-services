import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { money } from '@/features/vendor/lib/pod';
import { Feedback } from '@/lib/haptics';
import type { CourierChoice } from '@/types/order';
import { arrivalText, CHOOSE_DELIVERY, CHOOSE_NOTE } from '../lib/courier-choice';

/** The courier companies that can bring this order, with what each costs. Same as the website. */
export function CourierChoices({ couriers, value, onChange }: { couriers: CourierChoice[]; value: number | null; onChange: (id: number) => void }) {
  return (
    <View style={styles.section}>
      <Text style={styles.overline}>{CHOOSE_DELIVERY}</Text>
      <View style={styles.list} accessibilityRole="radiogroup" accessibilityLabel={CHOOSE_DELIVERY}>
        {couriers.map((c) => (
          <Pressable
            key={c.id}
            accessibilityRole="radio"
            accessibilityState={{ checked: c.id === value }}
            onPress={() => {
              Feedback.tap();
              onChange(c.id);
            }}
            style={[styles.card, c.id === value && styles.picked]}
          >
            <View style={styles.text}>
              <Text style={styles.title}>{c.labels.join(' · ')}</Text>
              <Text style={styles.small}>{c.name}</Text>
              <Text style={styles.small}>{arrivalText(c.due)}</Text>
              <Text style={styles.faint}>{c.why}</Text>
            </View>
            <Text style={styles.title}>{money(c.charge)}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={styles.faint}>{CHOOSE_NOTE}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: Spacing.two },
  overline: { ...Typography.overline, color: Brand.textMuted, marginTop: Spacing.three },
  list: { gap: Spacing.two },
  card: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, padding: Spacing.three, borderRadius: Radius.lg, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border },
  picked: { borderColor: Brand.primary },
  text: { flex: 1, gap: 2 },
  title: { ...Typography.bodyStrong, color: Brand.text },
  small: { ...Typography.caption, color: Brand.textMuted },
  faint: { ...Typography.caption, fontSize: 12, color: Brand.textFaint },
});
