import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { errorText } from '@/features/events/lib/messages';
import { money } from '@/features/vendor/lib/pod';
import { useAuthToken } from '@/hooks/use-auth-token';
import { withActionKey } from '@/lib/api-client';
import { rangeText } from '@/lib/booking/slots';
import { Feedback } from '@/lib/haptics';
import { TurfService } from '@/services/turf-service';
import type { TurfBooking, TurfExtension } from '@/types/turf';
import { turfReturn } from '../lib/checkout';

/** Adding the next free slot to a game that's booked: its own booking, paid on its own. */
export function PlayLonger({ booking }: { booking: TurfBooking }) {
  const router = useRouter();
  const token = useAuthToken();
  const [next, setNext] = useState<TurfExtension | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const look = async () => {
    setBusy(true);
    setFailure(null);
    try {
      setNext(await TurfService.extension(token, booking.id));
    } catch (err) {
      setFailure(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const extend = async (startAt: string, expectedTotal: number) => {
    setBusy(true);
    setFailure(null);
    try {
      const placed = await withActionKey('turf-extend', { id: booking.id, startAt, expectedTotal }, (idempotencyKey) =>
        TurfService.extend(token, booking.id, { startAt, expectedTotal, returnTo: turfReturn() }, { idempotencyKey }),
      );
      Feedback.success();
      setNext(null);
      router.push({ pathname: '/(customer)/turf/booking/[id]', params: { id: placed.booking.id, ...(placed.checkoutUrl ? { pay: '1' } : { fresh: '1' }) } });
    } catch (err) {
      Feedback.error();
      setNext(null);
      setFailure(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const slot = next?.slot;
  return (
    <View style={styles.box}>
      <Text style={styles.title}>Play longer</Text>
      <Text style={styles.text}>
        {!next
          ? 'See if the next slot is free and add it to this game.'
          : slot
            ? `${rangeText(slot.start, slot.end)} is free for ${money(next.total)}${next.platformFee ? `, including a ${money(next.platformFee)} platform fee` : ''}. It’s its own booking. ${next.refundRule}`
            : (next.why ?? 'The next slot isn’t free.')}
      </Text>
      {failure ? <ErrorBanner message={failure} /> : null}
      {next && slot ? (
        <PrimaryButton label={`Add it and pay ${money(next.total)}`} loading={busy} onPress={() => void extend(slot.startAt, next.total)} />
      ) : (
        <PrimaryButton label={next ? 'Check again' : 'Check the next slot'} variant="outline" loading={busy} onPress={() => void look()} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: Spacing.two, padding: Spacing.three, borderRadius: Radius.lg, borderWidth: 1, borderColor: Brand.border, backgroundColor: Brand.surface },
  title: { ...Typography.bodyStrong, fontSize: 15, color: Brand.text },
  text: { ...Typography.caption, fontSize: 14, color: Brand.textMuted },
});
