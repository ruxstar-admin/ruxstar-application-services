import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { Stepper } from '@/components/ui/Stepper';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { dateText, freezePreview } from '../lib/gym';
import { DayPicker } from './DayPicker';

/** Picking a freeze: the first day off, how many days in a row, and where the membership's end moves to. */
export function FreezeSheet({
  visible,
  span,
  endDate,
  loading,
  failure,
  onConfirm,
  onClose,
}: {
  visible: boolean;
  span: { first: string; last: string; maxDays: number };
  endDate: string;
  loading: boolean;
  failure: string | null;
  onConfirm: (from: string, days: number) => void;
  onClose: () => void;
}) {
  const [from, setFrom] = useState<string | null>(span.first);
  const [days, setDays] = useState(Math.min(7, span.maxDays));
  const preview = from ? freezePreview(from, days, endDate) : null;

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Freeze your membership">
      <View style={styles.body}>
        <Text style={styles.muted}>{`You have ${span.maxDays} freeze day${span.maxDays === 1 ? '' : 's'} left. Your membership ends later by as many days as you freeze.`}</Text>
        <Text style={styles.label}>First day off</Text>
        <DayPicker first={span.first} last={span.last} value={from} onChange={setFrom} note="can freeze from" />
        <View style={styles.row}>
          <Text style={styles.label}>Days</Text>
          <Stepper value={days} min={1} max={span.maxDays} onChange={setDays} label="Days to freeze" />
        </View>
        {preview ? (
          <Text style={styles.muted}>{`Frozen ${dateText(from!)} to ${dateText(preview.to)}. Your membership then ends on ${dateText(preview.endDate)}.`}</Text>
        ) : null}
        {failure ? <ErrorBanner message={failure} /> : null}
        <PrimaryButton label={`Freeze ${days} day${days === 1 ? '' : 's'}`} loading={loading} disabled={!from} onPress={() => from && onConfirm(from, days)} />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: Spacing.three, paddingBottom: Spacing.three },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: { ...Typography.bodyStrong, fontSize: 15, color: Brand.text },
  muted: { ...Typography.caption, fontSize: 14, color: Brand.textMuted },
});
