import { useState } from 'react';
import { StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { dayName, shortMoney, ticksFor, xOf, yOf } from '@/features/vendor/lib/earnings';
import { money } from '@/features/vendor/lib/pod';
import type { Earnings } from '@/types/vendor-dashboard';

const HEIGHT = 160;
const LEFT = 52;
const PAD = 8;

/** Checked together for colour-blind readers on `Brand.surface`. */
const SERIES = [
  { key: 'sales', label: 'Sales', color: '#338ced' },
  { key: 'earnings', label: 'Your earnings', color: '#e76624' },
] as const;

/** Two lines over the days, on one rupee axis. Touch it for one day's amounts. */
export function EarningsChart({ days }: { days: Earnings['days'] }) {
  const [width, setWidth] = useState(0);
  const [at, setAt] = useState<number | null>(null);
  const ticks = ticksFor(days.flatMap((d) => [d.sales, d.earnings]));
  const plot = Math.max(0, width - LEFT - PAD);
  const last = days.length - 1;
  const x = (i: number) => LEFT + xOf(i, days.length, plot);
  const y = (value: number) => PAD + yOf(value, ticks, HEIGHT);
  const shown = at === null ? null : days[Math.min(at, last)]!;
  const touch = (e: GestureResponderEvent) => setAt(Math.max(0, Math.min(last, Math.round(((e.nativeEvent.locationX - LEFT) / (plot || 1)) * last))));

  return (
    <View>
      <View style={styles.legend}>
        {SERIES.map((s) => (
          <View key={s.key} style={styles.item}>
            <View style={[styles.key, { backgroundColor: s.color }]} />
            <Text style={styles.label}>{s.label}</Text>
            {shown ? <Text style={styles.value}>{money(shown[s.key])}</Text> : null}
          </View>
        ))}
        {shown ? <Text style={styles.value}>{dayName(shown.day)}</Text> : null}
      </View>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={`Sales and earnings from ${dayName(days[0]!.day)} to ${dayName(days[last]!.day)}. See each day has every amount.`}
        style={styles.plot}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onResponderGrant={touch}
        onResponderMove={touch}
      >
        {width ? (
          <Svg width={width} height={HEIGHT + PAD + 24} pointerEvents="none">
            {ticks.map((t) => (
              <Line key={t} x1={LEFT} x2={LEFT + plot} y1={y(t)} y2={y(t)} stroke={Brand.border} />
            ))}
            {ticks.map((t) => (
              <SvgText key={t} x={LEFT - 8} y={y(t) + 4} textAnchor="end" fontSize={12} fill={Brand.textMuted}>
                {shortMoney(t)}
              </SvgText>
            ))}
            <SvgText x={x(0)} y={HEIGHT + PAD + 20} textAnchor={last ? 'start' : 'middle'} fontSize={12} fill={Brand.textMuted}>
              {dayName(days[0]!.day)}
            </SvgText>
            {last ? (
              <SvgText x={x(last)} y={HEIGHT + PAD + 20} textAnchor="end" fontSize={12} fill={Brand.textMuted}>
                {dayName(days[last]!.day)}
              </SvgText>
            ) : null}
            {shown ? <Line x1={x(at!)} x2={x(at!)} y1={PAD} y2={HEIGHT + PAD} stroke={Brand.textFaint} /> : null}
            {SERIES.map((s) => (
              <Polyline
                key={s.key}
                points={days.map((d, i) => `${x(i)},${y(d[s.key])}`).join(' ')}
                fill="none"
                stroke={s.color}
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            ))}
            {shown || !last
              ? SERIES.map((s) => <Circle key={s.key} cx={x(at ?? 0)} cy={y((shown ?? days[0]!)[s.key])} r={5} fill={s.color} stroke={Brand.surface} strokeWidth={2} />)
              : null}
          </Svg>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: Spacing.three, rowGap: Spacing.one, minHeight: 24, marginBottom: Spacing.two },
  item: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  key: { width: 14, height: 3, borderRadius: 2 },
  label: { ...Typography.caption, color: Brand.textMuted },
  value: { ...Typography.caption, color: Brand.text, fontVariant: ['tabular-nums'] },
  plot: { minHeight: HEIGHT + PAD + 24 },
});
