import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Spacing } from '@/constants/theme';
import { DayCell, MonthGrid, MonthHeader } from '@/features/halls/components/MonthGrid';
import { monthOf, shiftMonth } from '@/features/halls/lib/calendar';

/** A month calendar to pick one day from `first` to `last`, and `extra` beyond them (a renewal's start). */
export function DayPicker({
  first,
  last,
  extra,
  value,
  onChange,
  note,
}: {
  first: string;
  last: string;
  extra?: string | null;
  value: string | null;
  onChange: (day: string) => void;
  /** What a pickable day is, for screen readers: "can start". */
  note: string;
}) {
  const lastMonth = monthOf(extra && extra > last ? extra : last);
  const [month, setMonth] = useState(() => monthOf(value ?? first));
  const pickable = (d: string) => (d >= first && d <= last) || d === extra;

  return (
    <View style={styles.wrap}>
      <MonthHeader month={month} canPrev={month > monthOf(first)} canNext={month < lastMonth} onShift={(n) => setMonth((m) => shiftMonth(m, n))} />
      <MonthGrid
        month={month}
        renderDay={(d) => {
          if (d === value) return <DayCell day={d} state="selected" note="picked" onPress={() => onChange(d)} />;
          return pickable(d) ? <DayCell day={d} state="free" note={note} onPress={() => onChange(d)} /> : <DayCell day={d} state="closed" note="can't pick" />;
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.two },
});
