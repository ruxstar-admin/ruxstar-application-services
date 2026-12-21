import { memo, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CELL_LOOK } from '@/components/booking';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { useStableHandler } from '@/hooks/use-stable-handler';
import { clockText } from '@/lib/booking/slots';
import { Feedback } from '@/lib/haptics';
import type { StartTime } from '@/types/appointments';

const COLUMNS = 4;

/** A day's start times as a grid; one can be picked. Taken times stay in place, greyed, so the day reads in order. */
export function TimeGrid({ times, value, onChange, emptyText }: { times: readonly StartTime[]; value: string | null; onChange: (startAt: string) => void; emptyText: string }) {
  const rows = useMemo(() => {
    const out: StartTime[][] = [];
    for (let i = 0; i < times.length; i += COLUMNS) out.push(times.slice(i, i + COLUMNS));
    return out;
  }, [times]);
  const press = useStableHandler((startAt: string) => {
    if (startAt === value) return;
    Feedback.select();
    onChange(startAt);
  });

  if (!times.length) return <Text style={styles.empty}>{emptyText}</Text>;

  return (
    <View style={styles.grid}>
      {rows.map((row) => (
        <View key={row[0]!.startAt} style={styles.row}>
          {row.map((t) => (
            <TimeCell key={t.startAt} time={t} picked={t.startAt === value} onPress={press} />
          ))}
          {Array.from({ length: COLUMNS - row.length }, (_, i) => (
            <View key={`gap${i}`} style={styles.spacer} />
          ))}
        </View>
      ))}
    </View>
  );
}

const TimeCell = memo(function TimeCell({ time, picked, onPress }: { time: StartTime; picked: boolean; onPress: (startAt: string) => void }) {
  const look = CELL_LOOK[picked ? 'selected' : time.free ? 'free' : 'booked'];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${clockText(time.start)}, ${picked ? 'Selected' : look.label}`}
      accessibilityState={{ selected: picked, disabled: !time.free }}
      disabled={!time.free}
      onPress={() => onPress(time.startAt)}
      style={({ pressed }) => [styles.cell, { backgroundColor: look.bg, borderColor: look.border }, look.dashed && styles.dashed, pressed && styles.pressed]}
    >
      <Text style={[styles.time, { color: look.text }, !time.free && styles.struck]}>{clockText(time.start)}</Text>
      {picked ? <Ionicons name={look.icon} size={12} color={Brand.text} /> : null}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  grid: { gap: Spacing.two },
  row: { flexDirection: 'row', gap: Spacing.two },
  spacer: { flex: 1 },
  cell: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: Radius.md, borderWidth: 1, gap: 2 },
  dashed: { borderStyle: 'dashed' },
  pressed: { opacity: 0.75 },
  time: { ...Typography.bodyStrong, fontSize: 14 },
  struck: { textDecorationLine: 'line-through' },
  empty: { ...Typography.body, fontSize: 15, color: Brand.textMuted, paddingVertical: Spacing.three, textAlign: 'center' },
});
