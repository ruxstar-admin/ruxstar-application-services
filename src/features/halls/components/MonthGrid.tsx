import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CELL_LOOK } from '@/components/booking';
import { Brand, Radius, Typography } from '@/constants/theme';
import { dayLong } from '@/lib/booking/days';
import type { BoardState } from '@/lib/booking/board';
import { Feedback } from '@/lib/haptics';
import { dayNumber, monthLabel, monthWeeks, WEEKDAY_HEADERS } from '../lib/calendar';

function Arrow({ icon, label, disabled, onPress }: { icon: 'chevron-back' | 'chevron-forward'; label: string; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={8}
      onPress={() => {
        Feedback.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.arrow, disabled && styles.off, pressed && styles.pressed]}
    >
      <Ionicons name={icon} size={20} color={Brand.text} />
    </Pressable>
  );
}

/** The month's name between previous and next arrows. */
export function MonthHeader({ month, canPrev, canNext, onShift }: { month: string; canPrev: boolean; canNext: boolean; onShift: (n: number) => void }) {
  return (
    <View style={styles.header}>
      <Arrow icon="chevron-back" label="Previous month" disabled={!canPrev} onPress={() => onShift(-1)} />
      <Text style={styles.month} accessibilityRole="header">
        {monthLabel(month)}
      </Text>
      <Arrow icon="chevron-forward" label="Next month" disabled={!canNext} onPress={() => onShift(1)} />
    </View>
  );
}

/** A month in weeks from Monday; each day drawn by `renderDay`. */
export function MonthGrid({ month, renderDay }: { month: string; renderDay: (day: string) => ReactNode }) {
  return (
    <View style={styles.grid}>
      <View style={styles.row} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {WEEKDAY_HEADERS.map((d) => (
          <Text key={d} style={styles.weekday}>
            {d}
          </Text>
        ))}
      </View>
      {monthWeeks(month).map((week, i) => (
        <View key={i} style={styles.row}>
          {week.map((day, j) => (
            <View key={day ?? `blank-${j}`} style={styles.slot}>
              {day ? renderDay(day) : null}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

/** One day on the customer's calendar, drawn like a slot: free, some taken, all taken, closed or picked. */
export function DayCell({ day, state, note, onPress }: { day: string; state: BoardState; note: string; onPress?: () => void }) {
  const look = CELL_LOOK[state];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${dayLong(day)}, ${note}`}
      accessibilityState={{ disabled: !onPress, selected: state === 'selected' }}
      disabled={!onPress}
      onPress={() => {
        Feedback.select();
        onPress?.();
      }}
      style={({ pressed }) => [styles.day, { backgroundColor: look.bg, borderColor: look.border }, look.dashed && styles.dashed, pressed && styles.pressed]}
    >
      <Text style={[styles.dayText, { color: look.text }]}>{dayNumber(day)}</Text>
      <Ionicons name={look.icon} size={10} color={look.iconColor} />
    </Pressable>
  );
}

/** One day on the venue's desk: its morning and evening halves, each drawn by how it stands. */
export function HalvesCell({ day, am, pm, picked, note, onPress }: { day: string; am: BoardState; pm: BoardState; picked: boolean; note: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${dayLong(day)}, ${note}`}
      accessibilityState={{ selected: picked }}
      onPress={() => {
        Feedback.select();
        onPress();
      }}
      style={({ pressed }) => [styles.halves, picked && styles.picked, pressed && styles.pressed]}
    >
      <Text style={styles.halvesDay}>{dayNumber(day)}</Text>
      {[am, pm].map((state, i) => {
        const look = CELL_LOOK[state];
        return (
          <View key={i} style={[styles.half, { backgroundColor: look.bg, borderColor: look.border }, look.dashed && styles.dashed]}>
            <Ionicons name={look.icon} size={9} color={look.iconColor} />
          </View>
        );
      })}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  arrow: { width: 40, height: 40, borderRadius: Radius.pill, backgroundColor: Brand.surfaceAlt, alignItems: 'center', justifyContent: 'center' },
  month: { ...Typography.heading, color: Brand.text },
  off: { opacity: 0.35 },
  pressed: { opacity: 0.7 },
  grid: { gap: 4 },
  row: { flexDirection: 'row', gap: 4 },
  weekday: { flex: 1, textAlign: 'center', ...Typography.caption, fontSize: 11, color: Brand.textFaint },
  slot: { flex: 1 },
  day: { aspectRatio: 1, borderRadius: Radius.sm, borderWidth: 1, alignItems: 'center', justifyContent: 'center', gap: 1 },
  dayText: { ...Typography.bodyStrong, fontSize: 14 },
  dashed: { borderStyle: 'dashed' },
  halves: { gap: 2, padding: 2, borderRadius: Radius.sm, borderWidth: 1, borderColor: 'transparent' },
  picked: { borderColor: Brand.primary },
  halvesDay: { ...Typography.caption, fontSize: 11, color: Brand.text, textAlign: 'center' },
  half: { height: 14, borderRadius: 4, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
