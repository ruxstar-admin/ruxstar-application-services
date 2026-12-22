import { StyleSheet, Text, TextInput, View } from 'react-native';
import { KeyedSelectField } from '@/components/ui/KeyedSelectField';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { HALF_HOURS } from '@/features/events/lib/events';
import { WEEK_ORDER } from '@/features/turf/lib/turf';
import { Feedback } from '@/lib/haptics';
import { rangeText } from '@/lib/booking/slots';
import { addSlot, copyDay, type SlotDraft } from '../lib/grocery-forms';

const DAY_NAME = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function SlotRow({ slot, onChange, onRemove }: { slot: SlotDraft; onChange: (patch: Partial<SlotDraft>) => void; onRemove: () => void }) {
  const name = `${DAY_NAME[slot.day]} ${rangeText(slot.start, slot.end)}`;
  return (
    <View style={styles.slot}>
      <View style={styles.pair}>
        <View style={styles.half}>
          <KeyedSelectField label="From" value={slot.start} options={HALF_HOURS} onChange={(start) => onChange({ start })} />
        </View>
        <View style={styles.half}>
          <KeyedSelectField label="To" value={slot.end} options={HALF_HOURS} onChange={(end) => onChange({ end })} />
        </View>
      </View>
      <View style={styles.capacity}>
        <Text style={styles.label}>Orders it takes</Text>
        <TextInput
          value={slot.capacity}
          onChangeText={(t) => onChange({ capacity: t.replace(/\D/g, '').slice(0, 3) })}
          keyboardType="number-pad"
          accessibilityLabel={`Orders ${name} takes`}
          style={styles.input}
          selectTextOnFocus
        />
        <TextLink label="Remove" muted onPress={onRemove} />
      </View>
    </View>
  );
}

/** A store's week of delivery slots, Monday first: each day's windows with how many orders each takes. */
export function SlotWeekEditor({ slots, onChange, maxSlots }: { slots: SlotDraft[]; onChange: (slots: SlotDraft[]) => void; maxSlots: number }) {
  const set = (key: string, patch: Partial<SlotDraft>) => onChange(slots.map((s) => (s.key === key ? { ...s, ...patch } : s)));
  const remove = (key: string) => {
    Feedback.tap();
    onChange(slots.filter((s) => s.key !== key));
  };
  const add = (day: number) => {
    Feedback.tap();
    onChange(addSlot(slots, day));
  };
  const full = slots.length >= maxSlots;

  return (
    <>
      {WEEK_ORDER.map((day) => {
        const mine = slots.filter((s) => s.day === day);
        return (
          <View key={day} style={styles.day}>
            <View style={styles.dayHead}>
              <Text style={styles.dayName}>{DAY_NAME[day]}</Text>
              <Text style={styles.small}>{mine.length ? `${mine.length} slot${mine.length === 1 ? '' : 's'}` : 'No delivery'}</Text>
            </View>
            {mine.map((s) => (
              <SlotRow key={s.key} slot={s} onChange={(patch) => set(s.key, patch)} onRemove={() => remove(s.key)} />
            ))}
            {full ? null : <TextLink label="Add a slot" onPress={() => add(day)} />}
          </View>
        );
      })}
      {slots.some((s) => s.day === 1) ? (
        <TextLink
          label="Use Monday’s slots every day"
          onPress={() => {
            Feedback.tap();
            onChange(copyDay(slots, 1));
          }}
        />
      ) : null}
      <Text style={styles.small}>{`${slots.length} of up to ${maxSlots} slots. A slot that ends before it starts runs past midnight.`}</Text>
    </>
  );
}

const styles = StyleSheet.create({
  small: { ...Typography.caption, color: Brand.textMuted },
  label: { ...Typography.body, color: Brand.text, flex: 1 },
  day: { gap: Spacing.two, padding: Spacing.three, borderRadius: Radius.lg, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border },
  dayHead: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  dayName: { ...Typography.bodyStrong, fontSize: 15, color: Brand.text, flex: 1 },
  slot: { gap: Spacing.two, paddingTop: Spacing.two, borderTopWidth: 1, borderTopColor: Brand.border },
  pair: { flexDirection: 'row', gap: Spacing.two },
  half: { flex: 1 },
  capacity: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  input: {
    width: 72,
    height: 44,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Brand.border,
    backgroundColor: Brand.bg,
    color: Brand.text,
    textAlign: 'center',
    ...Typography.bodyStrong,
  },
});
