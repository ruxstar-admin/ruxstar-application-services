import { useCallback, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { Badge } from '@/components/ui/Badge';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ReasonSheet } from '@/components/ui/ReasonSheet';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { Fact, Facts, Notice, Section } from '@/features/coaching/components/Parts';
import { errorText } from '@/features/events/lib/messages';
import { arrivalChoices, BOOKING_STATUS, deskCan, slotWhen } from '@/features/turf/lib/turf';
import { money } from '@/features/vendor/lib/pod';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { withActionKey } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { appointmentDeskOf } from '@/services/appointment-service';
import type { ApptModule, DeskAppointment, DeskPlace } from '@/types/appointments';
import { WORDS, appointmentState, durationText, patientText, staffText } from '../lib/appointments';

function AppointmentView({ module, booking, place, now, reload }: { module: ApptModule; booking: DeskAppointment; place: DeskPlace | null; now: number; reload: () => void }) {
  const token = useAuthToken();
  const words = WORDS[module];
  const api = appointmentDeskOf(module);
  const [busy, setBusy] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const status = BOOKING_STATUS[booking.status];
  const state = appointmentState(booking, 'desk', words);
  const canCancel = booking.canCancel && deskCan(place, `${module}.cancel`);
  const choices = arrivalChoices({ startAt: booking.startAt, endAt: booking.endAt, status: booking.status === 'confirmed' ? 'booked' : 'cancelled' }, now);
  const canMark = deskCan(place, `${module}.arrivals`) && (choices.arrived || choices.noShow);

  const mark = async (status: 'arrived' | 'no_show') => {
    setBusy(status);
    setFailure(null);
    try {
      await withActionKey(`${module}-arrival`, { id: booking.id, status }, (idempotencyKey) => api.arrival(token, booking.id, status, { idempotencyKey }));
      Feedback.success();
      reload();
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
    } finally {
      setBusy(null);
    }
  };

  const cancel = async (reason: string) => {
    setBusy('cancel');
    setFailure(null);
    try {
      await withActionKey(`${module}-desk-cancel`, { id: booking.id, reason }, (idempotencyKey) => api.cancel(token, booking.id, reason, { idempotencyKey }));
      Feedback.success();
      setAsking(false);
      reload();
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <ScreenContainer title={`Appointment #${booking.orderNo}`}>
      <View style={styles.head}>
        <View style={styles.headText}>
          <Text style={styles.title}>{booking.customer.name}</Text>
          <Text style={styles.muted}>{booking.services.map((s) => s.name).join(', ')}</Text>
          {state ? <Text style={styles.muted}>{state}</Text> : null}
        </View>
        <Badge label={status.label} tone={status.tone} />
      </View>
      {booking.customer.phone ? <TextLink label={`Call ${booking.customer.phone}`} onPress={() => Linking.openURL(`tel:${booking.customer.phone}`)} /> : null}
      {booking.status === 'cancelled' && booking.reason ? <Notice text={booking.reason} /> : null}
      {booking.refunds.map((r) => (
        <Notice key={`${r.at}|${r.amount}`} tone="success" text={`${money(r.amount)} ${r.status === 'done' ? 'refunded' : 'being refunded'}: ${r.reason}`} />
      ))}

      <Section title="When" />
      <Facts>
        <Fact icon="calendar-outline" title={slotWhen(booking.startAt, booking.endAt)} detail={[durationText(booking.minutes), booking.movedFrom ? `The ${words.customer} changed the time. It was ${slotWhen(booking.movedFrom, new Date(Date.parse(booking.movedFrom) + booking.minutes * 60_000).toISOString())}.` : null].filter(Boolean).join('\n')} />
        <Fact icon="person-outline" title={staffText(booking.staff)} detail={booking.anyStaff ? 'They asked for anyone free.' : null} />
        {booking.patient ? (
          <Fact
            icon="medkit-outline"
            title={patientText(booking.patient)}
            detail={[booking.patient.forSelf ? null : `Booked by ${booking.customer.name}`, booking.patient.reason].filter(Boolean).join('\n') || null}
          />
        ) : null}
        {booking.note ? <Fact icon="chatbox-outline" title={`Note from the ${words.customer}`} detail={booking.note} /> : null}
      </Facts>

      {canMark ? (
        <View style={styles.arrival}>
          <Text style={styles.text}>Did they come?</Text>
          <View style={styles.pair}>
            <View style={styles.half}>
              <PrimaryButton
                label="Arrived"
                variant={booking.arrival === 'arrived' ? 'primary' : 'outline'}
                disabled={!choices.arrived || booking.arrival === 'arrived'}
                loading={busy === 'arrived'}
                onPress={() => void mark('arrived')}
              />
            </View>
            <View style={styles.half}>
              <PrimaryButton
                label="No-show"
                variant={booking.arrival === 'no_show' ? 'primary' : 'outline'}
                disabled={!choices.noShow || booking.arrival === 'no_show'}
                loading={busy === 'no_show'}
                onPress={() => void mark('no_show')}
              />
            </View>
          </View>
        </View>
      ) : null}

      <Section title={booking.services.length === 1 ? words.Service : words.Services} />
      {booking.services.map((s) => (
        <View key={s.id} style={styles.line}>
          <Text style={styles.text}>{s.name}</Text>
          <Text style={styles.muted}>{`${durationText(s.minutes)} · ${money(s.price)}`}</Text>
        </View>
      ))}

      <View style={styles.summary}>
        <Text style={styles.label}>{`Paid ${money(booking.price.total)}${booking.price.platformFee ? `, including a ${money(booking.price.platformFee)} platform fee` : ''}`}</Text>
        {booking.price.discount ? <Text style={styles.label}>{`${money(booking.price.discount)} off${booking.coupon ? ` with ${booking.coupon.code}` : ''}`}</Text> : null}
        <Text style={styles.value}>{`Your share ${money(booking.vendorShare)}`}</Text>
      </View>

      {failure && !asking ? <ErrorBanner message={failure} onRetry={reload} /> : null}
      {canCancel ? <TextLink muted label="Cancel, refund in full" onPress={() => setAsking(true)} /> : null}

      <ReasonSheet
        visible={asking}
        title="Cancel and refund?"
        message={`${booking.customer.name} gets back everything they paid and sees your reason. The time opens up again.`}
        prompt="Why are you cancelling?"
        placeholder={module === 'clinic' ? 'Like “The doctor is called away for an emergency”' : 'Like “The stylist is unwell today”'}
        confirmLabel="Cancel and refund"
        loading={busy === 'cancel'}
        failure={failure}
        onConfirm={(reason) => void cancel(reason)}
        onCancel={() => setAsking(false)}
      />
    </ScreenContainer>
  );
}

/** One salon or clinic appointment, for its desk: who and when, the patient, arrivals, money, and cancelling with a full refund. */
export function DeskAppointmentScreen({ module }: { module: ApptModule }) {
  const token = useAuthToken();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [now, setNow] = useState(Date.now);
  const booking = useAsyncResource(() => appointmentDeskOf(module).booking(token, id), `${module}|${id}`);
  const places = useAsyncResource(() => appointmentDeskOf(module).places(token), `${module}-desk`);
  const reloadBooking = booking.reload;
  const reload = useCallback(() => {
    setNow(Date.now());
    reloadBooking();
  }, [reloadBooking]);
  useRefetchOnFocus(reload);
  const place = places.data?.find((p) => p.id === booking.data?.place.id) ?? null;
  return booking.data ? (
    <AppointmentView module={module} booking={booking.data} place={place} now={now} reload={reload} />
  ) : (
    <ScreenContainer title="Appointment">
      <AsyncBoundary loading={booking.loading} error={booking.error} hasData={false} onRetry={booking.reload} skeletonRows={4}>
        {null}
      </AsyncBoundary>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', gap: Spacing.three, alignItems: 'flex-start' },
  headText: { flex: 1, gap: 2 },
  title: { ...Typography.heading, color: Brand.text },
  muted: { ...Typography.caption, fontSize: 14, color: Brand.textMuted },
  text: { ...Typography.body, fontSize: 15, color: Brand.text },
  line: { gap: 2 },
  label: { ...Typography.caption, color: Brand.textMuted },
  value: { ...Typography.bodyStrong, fontSize: 15, color: Brand.text },
  summary: { gap: 4, padding: Spacing.three, borderRadius: Radius.lg, borderWidth: 1, borderColor: Brand.border },
  arrival: { gap: Spacing.two, padding: Spacing.three, borderRadius: Radius.lg, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border },
  pair: { flexDirection: 'row', gap: Spacing.two },
  half: { flex: 1 },
});
