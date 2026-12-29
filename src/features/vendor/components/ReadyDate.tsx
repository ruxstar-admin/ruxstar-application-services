import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { dayLabel, readyMovedLine } from '@/features/pod/lib/order';
import { useAuthToken } from '@/hooks/use-auth-token';
import { IdempotentAttempt, type WriteOptions } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import type { ShopOrder, TeamOrder } from '@/types/order';

interface ReadyDateProps<T extends ShopOrder | TeamOrder> {
  order: T;
  delay: (token: string, orderId: string, days: number, reason: string, options: WriteOptions) => Promise<T>;
  canManage: boolean;
  onChanged: (order: T) => void;
}

/** The shop's ready date while it makes the order, and a way to move it. Same as the website. */
export function ReadyDate<T extends ShopOrder | TeamOrder>({ order, delay, canManage, onChanged }: ReadyDateProps<T>) {
  const token = useAuthToken();
  const [open, setOpen] = useState(false);
  const [days, setDays] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const attempt = useRef(new IdempotentAttempt());
  if (!order.readyBy || (order.status !== 'accepted' && order.status !== 'printing')) return null;
  const count = Number(days || '0');
  const moved = readyMovedLine(order);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const next = await delay(token, order.id, count, reason.trim(), { idempotencyKey: attempt.current.keyFor([count, reason.trim()]) });
      Feedback.success();
      attempt.current.settle();
      setOpen(false);
      setDays('');
      setReason('');
      onChanged(next);
    } catch (err) {
      attempt.current.settle(err);
      setError(err instanceof Error ? err.message : 'Could not move the date. Try again.');
      Feedback.error();
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{`Ready by ${dayLabel(order.readyBy)}`}</Text>
      {moved ? <Text style={styles.muted}>{moved}</Text> : null}
      {canManage ? <PrimaryButton label="Need more time" variant="outline" onPress={() => setOpen(true)} /> : null}
      <BottomSheet visible={open} onClose={() => setOpen(false)} title="Need more time">
        <Text style={styles.muted}>The customer is told the new date and your reason. They can still report the order late from the first date you promised.</Text>
        <InputField label="How many more days?" value={days} onChangeText={(text) => setDays(text.replace(/\D/g, '').slice(0, 2))} keyboardType="number-pad" placeholder="2" />
        <InputField label="Reason" value={reason} onChangeText={setReason} maxLength={300} multiline placeholder="For example: waiting for more paper" />
        {error ? <ErrorBanner message={error} /> : null}
        <PrimaryButton label="Move the ready date" onPress={save} loading={busy} disabled={count < 1 || reason.trim().length < 5} />
        <PrimaryButton label="Cancel" variant="outline" onPress={() => setOpen(false)} disabled={busy} />
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: Spacing.two, padding: Spacing.three, borderRadius: Radius.lg, backgroundColor: Brand.surfaceAlt, marginTop: Spacing.two },
  title: { ...Typography.bodyStrong, color: Brand.text },
  muted: { ...Typography.caption, color: Brand.textMuted },
});
