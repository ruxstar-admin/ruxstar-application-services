import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { money } from '@/features/vendor/lib/pod';
import { Feedback } from '@/lib/haptics';
import type { ServiceView } from '@/types/appointments';
import { durationText } from '../lib/appointments';

/** Services to tick, up to `max`; they're done in the order picked, so the order is kept and shown. */
export function ServicePicker({ services, value, max, onChange }: { services: readonly ServiceView[]; value: string[]; max: number; onChange: (ids: string[]) => void }) {
  return (
    <View style={styles.list}>
      {services.map((s) => {
        const at = value.indexOf(s.id);
        const on = at >= 0;
        const full = !on && value.length >= max;
        const detail = `${durationText(s.minutes)} · ${money(s.price)}`;
        return (
          <Pressable
            key={s.id}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on, disabled: full }}
            accessibilityLabel={[s.name, detail, s.category.name].join(', ')}
            disabled={full}
            onPress={() => {
              Feedback.select();
              onChange(on ? value.filter((id) => id !== s.id) : [...value, s.id]);
            }}
            style={({ pressed }) => [styles.row, on && styles.rowOn, full && styles.off, pressed && styles.pressed]}
          >
            <Ionicons name={on ? 'checkbox' : 'square-outline'} size={22} color={on ? Brand.primarySoft : Brand.textMuted} />
            <View style={styles.text}>
              <Text style={styles.name}>{s.name}</Text>
              <Text style={styles.small}>{[s.category.name, s.description].filter(Boolean).join(' · ')}</Text>
            </View>
            <View style={styles.right}>
              <Text style={styles.price}>{money(s.price)}</Text>
              <Text style={styles.small}>{durationText(s.minutes)}</Text>
              {on && value.length > 1 ? <Text style={styles.order}>{`${at + 1} of ${value.length}`}</Text> : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: Spacing.two },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, minHeight: 56, padding: Spacing.three, borderRadius: Radius.md, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border },
  rowOn: { borderColor: Brand.primary },
  off: { opacity: 0.5 },
  pressed: { opacity: 0.8 },
  text: { flex: 1, gap: 2 },
  name: { ...Typography.bodyStrong, fontSize: 15, color: Brand.text },
  small: { ...Typography.caption, color: Brand.textMuted },
  right: { alignItems: 'flex-end', gap: 2 },
  price: { ...Typography.bodyStrong, fontSize: 14, color: Brand.primarySoft },
  order: { ...Typography.caption, fontSize: 11, color: Brand.primarySoft },
});
