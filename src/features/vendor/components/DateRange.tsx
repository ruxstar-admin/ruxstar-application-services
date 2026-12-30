import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { FilterButton } from '@/components/ui/Dropdown';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { Spacing } from '@/constants/theme';
import { DayField } from '@/features/certificates/components/DayField';
import { daysLabel, reversed, type Days } from '@/features/vendor/lib/days';

/** Two days, both included, in India time. Nothing changes until Show is pressed. */
export function DateRange({ days, onChange }: { days: Days; onChange: (days: Days) => void }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Days>(days);
  const wrong = reversed(draft);
  const done = (next: Days) => {
    onChange(next);
    setOpen(false);
  };

  return (
    <View style={styles.row}>
      <FilterButton
        label={daysLabel(days)}
        active={!!days.from || !!days.to}
        icon="calendar-outline"
        onPress={() => {
          setDraft(days);
          setOpen(true);
        }}
      />
      <BottomSheet visible={open} onClose={() => setOpen(false)} title="Dates, India time">
        <View style={styles.fields}>
          <DayField label="From" value={draft.from ?? ''} optional onChange={(day) => setDraft((d) => ({ ...d, from: day || undefined }))} />
          <DayField
            label="To"
            value={draft.to ?? ''}
            optional
            error={wrong ? 'The end date is before the start date.' : undefined}
            onChange={(day) => setDraft((d) => ({ ...d, to: day || undefined }))}
          />
          <PrimaryButton label="Show" disabled={wrong} onPress={() => done(draft)} />
          <PrimaryButton label="Clear dates" variant="outline" onPress={() => done({})} />
        </View>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  fields: { gap: Spacing.three },
});
