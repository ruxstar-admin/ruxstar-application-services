import { StyleSheet, Switch, Text, View } from 'react-native';
import { KeyedSelectField } from '@/components/ui/KeyedSelectField';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { Feedback } from '@/lib/haptics';
import type { DayHours } from '../lib/forms';
import { WEEK_ORDER, WEEKDAY_SHORT } from '../lib/turf';
import { CLOSE_TIMES, OPEN_TIMES } from './PriceEditors';

const WEEKDAY_NAME = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** What a day is called: a court or a place opens and closes; a stylist or doctor works or has the day off. */
export interface HoursWords {
  on: string;
  off: string;
  from: string;
  to: string;
}

const OPENING: HoursWords = { on: 'Open', off: 'Closed', from: 'Opens', to: 'Closes' };

function DayRow({ day, hours, words, onChange }: { day: number; hours: DayHours; words: HoursWords; onChange: (h: DayHours) => void }) {
  return (
    <View style={styles.day}>
      <View style={styles.dayHead}>
        <Text style={styles.dayName}>{WEEKDAY_NAME[day]}</Text>
        <Text style={styles.small}>{hours.open ? words.on : words.off}</Text>
        <Switch
          value={hours.open}
          onValueChange={(open) => {
            Feedback.select();
            onChange({ ...hours, open });
          }}
          trackColor={{ false: Brand.disabled, true: Brand.primaryDeep }}
          thumbColor={Brand.text}
          accessibilityLabel={`${words.on} on ${WEEKDAY_NAME[day]}`}
        />
      </View>
      {hours.open ? (
        <View style={styles.pair}>
          <View style={styles.half}>
            <KeyedSelectField label={words.from} value={hours.from} options={OPEN_TIMES} onChange={(v) => onChange({ ...hours, from: v })} />
          </View>
          <View style={styles.half}>
            <KeyedSelectField label={words.to} value={hours.to} options={CLOSE_TIMES} onChange={(v) => onChange({ ...hours, to: v })} />
          </View>
        </View>
      ) : null}
    </View>
  );
}

/** A week of hours, Monday first, with a switch per day and a link to copy Monday's hours to every day. `hours` is by weekday, 0 = Sunday. */
export function WeekHours({ hours, onChange, error, words = OPENING }: { hours: DayHours[]; onChange: (hours: DayHours[]) => void; error?: string; words?: HoursWords }) {
  const copyMonday = () => {
    Feedback.tap();
    onChange(hours.map(() => ({ ...hours[1]! })));
  };
  return (
    <>
      {WEEK_ORDER.map((d) => (
        <DayRow key={d} day={d} hours={hours[d]!} words={words} onChange={(h) => onChange(hours.map((x, i) => (i === d ? h : x)))} />
      ))}
      <TextLink label={`Use ${WEEKDAY_SHORT[1]}’s hours every day`} onPress={copyMonday} />
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </>
  );
}

const styles = StyleSheet.create({
  small: { ...Typography.caption, color: Brand.textMuted },
  error: { ...Typography.caption, color: Brand.error },
  pair: { flexDirection: 'row', gap: Spacing.two },
  half: { flex: 1 },
  day: { gap: Spacing.two, padding: Spacing.three, borderRadius: Radius.lg, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border },
  dayHead: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  dayName: { ...Typography.bodyStrong, fontSize: 15, color: Brand.text, flex: 1 },
});
