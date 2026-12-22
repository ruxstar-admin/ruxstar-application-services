import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { Skeleton } from '@/components/ui/Skeleton';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { PickCard } from '@/features/coaching/components/Parts';
import { useNow } from '@/features/coaching/hooks/use-now';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { rangeText } from '@/lib/booking/slots';
import { GroceryService } from '@/services/grocery-service';
import type { SlotPick } from '@/types/grocery';
import { dateText, leftText, slotOpen, slotsByDate } from '../lib/grocery';

interface SlotPickerProps {
  storeId: string;
  value: SlotPick | null;
  onChange: (pick: SlotPick) => void;
  /** Bump it to load the slots again, as after "This slot is full". */
  round: number;
  /** Show "Pick a delivery time" in red. */
  missing?: boolean;
}

/** When a grocery delivery comes: as soon as possible when the store offers it now, or a window on one of the next days. */
export function SlotPicker({ storeId, value, onChange, round, missing }: SlotPickerProps) {
  const token = useAuthToken();
  const { data, loading, error, reload } = useAsyncResource(() => GroceryService.slots(token, storeId), `${storeId}|${round}`);
  const [day, setDay] = useState<string | null>(null);
  const now = useNow();

  if (!data) {
    return loading ? <Skeleton height={120} radius={16} /> : <ErrorBanner message={error ? 'Could not load the delivery slots.' : 'No delivery slots.'} onRetry={reload} />;
  }
  const days = slotsByDate(data.slots);
  const picked = value?.kind === 'slot' ? value : null;
  const shown = days.find((d) => d.date === (day ?? picked?.date)) ?? days[0];

  return (
    <View style={styles.container}>
      {data.asap.offered ? (
        <PickCard
          title="As soon as possible"
          lines={['The store sends it as soon as it’s packed.']}
          picked={value?.kind === 'asap'}
          disabled={!data.asap.now}
          note={data.asap.now ? null : (data.asap.whyNot ?? 'Not right now.')}
          onPress={() => onChange({ kind: 'asap' })}
        />
      ) : null}
      {days.length ? (
        <>
          <ChoiceChips options={days.map((d) => ({ key: d.date, label: dateText(d.date, now) }))} value={shown?.date ?? ''} onChange={setDay} secondary />
          {shown?.slots.map((s) => {
            const open = slotOpen(s, now);
            return (
              <PickCard
                key={`${s.date}|${s.slotId}`}
                title={rangeText(s.start, s.end)}
                lines={[]}
                right={leftText(s) ?? undefined}
                picked={picked?.slotId === s.slotId && picked.date === s.date}
                disabled={!open}
                note={s.left <= 0 ? 'This slot is full. Pick another.' : open ? null : 'Closed for orders.'}
                onPress={() => onChange({ kind: 'slot', slotId: s.slotId, date: s.date })}
              />
            );
          })}
        </>
      ) : data.asap.offered ? null : (
        <Text style={styles.small}>No delivery slots in the next few days. Try pickup, or check back later.</Text>
      )}
      {missing && !value ? <Text style={styles.error}>Pick a delivery time.</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: Spacing.two },
  small: { ...Typography.caption, color: Brand.textMuted },
  error: { ...Typography.caption, color: Brand.error },
});
