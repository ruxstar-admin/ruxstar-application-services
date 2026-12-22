import { StyleSheet, Text, View } from 'react-native';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { KeyedSelectField } from '@/components/ui/KeyedSelectField';
import { ToggleRow } from '@/components/ui/ToggleRow';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { HALF_HOURS } from '@/features/events/lib/events';
import { cutoffText } from '../lib/grocery';
import type { DeliveryTimesDraft } from '../lib/grocery-forms';
import { SlotWeekEditor } from './SlotWeekEditor';

const CUTOFFS = [0, 30, 60, 120, 180, 240];
const cutoffLabel = (minutes: number) => (minutes === 0 ? 'Until it starts' : minutes < 60 ? `${minutes} min` : `${minutes / 60} hour${minutes === 60 ? '' : 's'}`);

/** A grocery store's delivery times: ASAP and its hours, how early slots close, and the week of slots. */
export function DeliveryTimesFields({ draft, onChange, maxSlots }: { draft: DeliveryTimesDraft; onChange: (draft: DeliveryTimesDraft) => void; maxSlots: number }) {
  const set = (patch: Partial<DeliveryTimesDraft>) => onChange({ ...draft, ...patch });
  const cutoffs = (CUTOFFS.includes(draft.cutoffMinutes) ? CUTOFFS : [...CUTOFFS, draft.cutoffMinutes].sort((a, b) => a - b)).map((m) => ({ key: String(m), label: cutoffLabel(m) }));

  return (
    <>
      <Text style={styles.section}>As soon as possible</Text>
      <View style={styles.card}>
        <ToggleRow title="Take ASAP orders" subtitle="Customers order for right away, while you’re open and within these hours" value={draft.asap} onValueChange={(asap) => set({ asap })} />
      </View>
      {draft.asap ? (
        <View style={styles.pair}>
          <View style={styles.half}>
            <KeyedSelectField label="From" value={draft.hours.from} options={HALF_HOURS} onChange={(from) => set({ hours: { ...draft.hours, from } })} />
          </View>
          <View style={styles.half}>
            <KeyedSelectField label="To" value={draft.hours.to} options={HALF_HOURS} onChange={(to) => set({ hours: { ...draft.hours, to } })} />
          </View>
        </View>
      ) : null}

      <Text style={styles.section}>Delivery slots</Text>
      <Text style={styles.hint}>Customers pick a window for today or the next few days. Each takes as many orders as you set.</Text>
      <Text style={styles.label}>Slots close</Text>
      <View style={styles.bleed}>
        <ChoiceChips options={cutoffs} value={String(draft.cutoffMinutes)} onChange={(m) => set({ cutoffMinutes: Number(m) })} />
      </View>
      <Text style={styles.hint}>{`${cutoffText(draft.cutoffMinutes)}.`}</Text>
      <SlotWeekEditor slots={draft.slots} onChange={(slots) => set({ slots })} maxSlots={maxSlots} />
    </>
  );
}

const styles = StyleSheet.create({
  section: { ...Typography.overline, color: Brand.textMuted, marginTop: Spacing.three },
  card: { borderRadius: Radius.lg, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border, paddingHorizontal: Spacing.three },
  pair: { flexDirection: 'row', gap: Spacing.two },
  half: { flex: 1 },
  bleed: { marginHorizontal: -Spacing.three },
  label: { ...Typography.bodyStrong, fontSize: 15, color: Brand.text },
  hint: { ...Typography.caption, color: Brand.textMuted },
});
