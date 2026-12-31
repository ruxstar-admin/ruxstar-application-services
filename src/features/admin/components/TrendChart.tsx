import { useState } from 'react';
import { StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { ticksFor, xOf, yOf } from '@/features/vendor/lib/earnings';

const HEIGHT = 150;
const LEFT = 64;
const PAD = 8;
/** The line colours of the earnings chart, checked together for colour-blind readers. */
const COLOURS = ['#338ced', '#e76624'];

/** One or two lines on one axis. Touch it for one point's amounts. Same as the website. */
export function TrendChart({
  name,
  labels,
  series,
  format,
  axis,
}: {
  name: string;
  labels: string[];
  series: { label: string; values: number[] }[];
  format: (n: number) => string;
  axis: (n: number) => string;
}) {
  const [width, setWidth] = useState(0);
  const [at, setAt] = useState<number | null>(null);
  const last = labels.length - 1;
  const ticks = ticksFor(series.flatMap((s) => s.values));
  const plot = Math.max(0, width - LEFT - PAD);
  const x = (i: number) => LEFT + xOf(i, labels.length, plot);
  const y = (value: number) => PAD + yOf(value, ticks, HEIGHT);
  const shown = at === null ? null : Math.min(at, last);
  const touch = (e: GestureResponderEvent) => setAt(Math.max(0, Math.min(last, Math.round(((e.nativeEvent.locationX - LEFT) / (plot || 1)) * last))));

  return (
    <View>
      <View style={styles.legend}>
        {series.map((s, i) =>
          series.length > 1 || shown !== null ? (
            <View key={s.label} style={styles.item}>
              {series.length > 1 ? (
                <>
                  <View style={[styles.key, { backgroundColor: COLOURS[i] }]} />
                  <Text style={styles.label}>{s.label}</Text>
                </>
              ) : null}
              {shown !== null ? <Text style={styles.value}>{format(s.values[shown]!)}</Text> : null}
            </View>
          ) : null,
        )}
        {shown !== null ? <Text style={styles.value}>{labels[shown]}</Text> : null}
      </View>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={`${name}, ${labels[0]} to ${labels[last]}. See every number has each amount.`}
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
                {axis(t)}
              </SvgText>
            ))}
            <SvgText x={x(0)} y={HEIGHT + PAD + 20} textAnchor={last ? 'start' : 'middle'} fontSize={12} fill={Brand.textMuted}>
              {labels[0]!.split(' to ')[0]}
            </SvgText>
            {last ? (
              <SvgText x={x(last)} y={HEIGHT + PAD + 20} textAnchor="end" fontSize={12} fill={Brand.textMuted}>
                {labels[last]!.split(' to ').at(-1)}
              </SvgText>
            ) : null}
            {shown !== null ? <Line x1={x(shown)} x2={x(shown)} y1={PAD} y2={HEIGHT + PAD} stroke={Brand.textFaint} /> : null}
            {series.map((s, i) => (
              <Polyline key={s.label} points={s.values.map((v, j) => `${x(j)},${y(v)}`).join(' ')} fill="none" stroke={COLOURS[i]} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            ))}
            {shown !== null || !last
              ? series.map((s, i) => <Circle key={s.label} cx={x(shown ?? 0)} cy={y(s.values[shown ?? 0]!)} r={5} fill={COLOURS[i]} stroke={Brand.surface} strokeWidth={2} />)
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
