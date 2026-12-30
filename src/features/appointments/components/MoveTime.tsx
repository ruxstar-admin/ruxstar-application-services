import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { DateStrip } from '@/components/booking';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { Skeleton } from '@/components/ui/Skeleton';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { Notice, Section } from '@/features/coaching/components/Parts';
import { errorText } from '@/features/events/lib/messages';
import { slotWhen } from '@/features/turf/lib/turf';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { withActionKey } from '@/lib/api-client';
import { ApiError } from '@/lib/api-error';
import { istDayKey } from '@/lib/booking/days';
import { Feedback } from '@/lib/haptics';
import { appointmentsOf } from '@/services/appointment-service';
import type { Appointment, ApptModule } from '@/types/appointments';
import { WORDS, noTimesText, timesOf } from '../lib/appointments';
import { TimeGrid } from './TimeGrid';

/** The customer's one change of time: a day, a free time with the same person, then the old and new times to confirm. */
export function MoveTime({ module, booking, onMoved, onClose }: { module: ApptModule; booking: Appointment; onMoved: () => void; onClose: () => void }) {
  const token = useAuthToken();
  const words = WORDS[module];
  const api = appointmentsOf(module);
  const [day, setDay] = useState(() => istDayKey(Date.now()));
  const [startAt, setStartAt] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const rules = useAsyncResource(() => api.rules(token), `${module}-rules`);
  const loaded = useAsyncResource(() => api.moveTimes(token, booking.id, day), `move|${booking.id}|${day}`);
  const today = loaded.data?.date === day ? loaded.data : null;
  const times = timesOf(today);
  const time = times.find((t) => t.startAt === startAt && t.free) ?? null;

  const move = async () => {
    if (!time) return;
    setBusy(true);
    setFailure(null);
    try {
      await withActionKey(`${module}-move`, { id: booking.id, startAt: time.startAt }, (idempotencyKey) => api.move(token, booking.id, time.startAt, { idempotencyKey }));
      Feedback.success();
      onMoved();
      onClose();
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
      if (err instanceof ApiError && err.code === 'CONFLICT') {
        setStartAt(null);
        loaded.reload();
      }
      setBusy(false);
    }
  };

  return (
    <View style={styles.box}>
      <Section title="Pick a new time" />
      <Text style={styles.small}>{`With ${booking.staff.name}, for the same ${words.services} and price. You can do this once.`}</Text>
      <DateStrip
        value={day}
        onChange={(next) => {
          setDay(next);
          setStartAt(null);
        }}
        count={Math.min(rules.data?.bookAheadDays ?? 13, 30) + 1}
      />
      {loaded.error && !today ? (
        <ErrorBanner message={errorText(loaded.error)} onRetry={loaded.reload} />
      ) : !today ? (
        <Skeleton height={48} radius={12} />
      ) : (
        <TimeGrid times={times} value={time?.startAt ?? null} onChange={setStartAt} emptyText={noTimesText(today, words)} />
      )}
      {time ? <Notice text={`Now: ${slotWhen(booking.startAt, booking.endAt)}\nNew: ${slotWhen(time.startAt, time.endAt)}`} /> : null}
      {failure ? <ErrorBanner message={failure} /> : null}
      <PrimaryButton label="Confirm new time" loading={busy} disabled={!time} onPress={() => void move()} />
      <TextLink muted label="Keep my time" onPress={onClose} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: Spacing.three },
  small: { ...Typography.caption, color: Brand.textMuted },
});
