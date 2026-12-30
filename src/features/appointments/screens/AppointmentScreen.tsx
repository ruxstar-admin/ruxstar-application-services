import { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { RefundLine } from '@/components/booking';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { Badge } from '@/components/ui/Badge';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { Fact, Facts, Notice, Section } from '@/features/coaching/components/Parts';
import { dayText, timeText } from '@/features/events/lib/events';
import { errorText } from '@/features/events/lib/messages';
import { OrderInvoices } from '@/features/invoices/components/OrderInvoices';
import { RateOrderCard } from '@/features/reviews/components/RateOrderCard';
import { BOOKING_STATUS, mapsUrl, slotWhen } from '@/features/turf/lib/turf';
import { money } from '@/features/vendor/lib/pod';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { withActionKey } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { appointmentsOf } from '@/services/appointment-service';
import { reviewsOf } from '@/services/review-service';
import type { Appointment, ApptModule } from '@/types/appointments';
import { MoveTime } from '../components/MoveTime';
import { WORDS, appointmentState, durationText, patientText, staffText } from '../lib/appointments';
import { apptReturn, openApptCheckout } from '../lib/checkout';
import { PendingPayment, useWhilePending } from '@/components/ui/PendingPayment';

const REVIEW_HINT: Record<ApptModule, string> = {
  salon: 'The service, the stylist, how clean and on time it was',
  clinic: 'The doctor, the wait, how you were looked after',
};

function AppointmentView({ module, booking, reload, openPay, fresh }: { module: ApptModule; booking: Appointment; reload: () => void; openPay: boolean; fresh: boolean }) {
  const router = useRouter();
  const token = useAuthToken();
  const words = WORDS[module];
  const api = appointmentsOf(module);
  const [paying, setPaying] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [moving, setMoving] = useState(false);
  const [now] = useState(Date.now);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const opened = useRef(false);
  const status = BOOKING_STATUS[booking.status];
  const unpaid = booking.status === 'awaiting_payment';
  const pending = unpaid && !!booking.paymentPending;
  useWhilePending(pending, reload);
  const confirmed = booking.status === 'confirmed';
  const state = appointmentState(booking, 'customer', words);

  const pay = useCallback(async () => {
    setPaying(true);
    setFailure(null);
    try {
      const { checkoutUrl } = await appointmentsOf(module).pay(token, booking.id, apptReturn(module));
      await openApptCheckout(module, checkoutUrl);
    } catch (err) {
      setFailure(errorText(err));
    } finally {
      setPaying(false);
      reload();
    }
  }, [module, token, booking.id, reload]);

  useEffect(() => {
    if (openPay && unpaid && !pending && !opened.current) {
      opened.current = true;
      void pay();
    }
  }, [openPay, unpaid, pending, pay]);

  const cancel = async () => {
    setBusy(true);
    setFailure(null);
    try {
      await withActionKey(`${module}-cancel`, { id: booking.id }, (idempotencyKey) => api.cancel(token, booking.id, { idempotencyKey }));
      Feedback.success();
      reload();
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
    } finally {
      setBusy(false);
      setCancelling(false);
    }
  };

  const change = booking.change;
  const back = booking.refundIfCancelled?.amount ?? 0;
  const footer = pending ? null : unpaid ? <PrimaryButton label={`Pay ${money(booking.price.total)}`} loading={paying} onPress={pay} /> : null;
  const where = `${booking.place.address}, ${booking.place.city}`;

  return (
    <ScreenContainer title="Appointment" footer={footer}>
      {fresh && confirmed ? (
        <View style={styles.yay}>
          <Ionicons name="checkmark-circle" size={22} color={Brand.success} />
          <Text style={styles.yayText}>{`You’re booked. See you at the ${words.place}!`}</Text>
        </View>
      ) : null}

      <View style={styles.head}>
        <View style={styles.headText}>
          <Text style={styles.title} accessibilityRole="link" onPress={() => router.push({ pathname: '/(customer)/appointments/[module]/[id]', params: { module, id: booking.place.id } })}>
            {booking.place.name}
          </Text>
          <Text style={styles.muted}>{booking.services.map((s) => s.name).join(', ')}</Text>
          {state ? <Text style={styles.muted}>{state}</Text> : null}
        </View>
        <Badge label={status.label} tone={status.tone} />
      </View>

      {pending ? <PendingPayment /> : null}
      {unpaid && !pending && booking.payBy ? <Notice tone="warning" text={`Pay by ${timeText(booking.payBy)} or the time goes back.`} /> : null}
      {booking.place.removed ? <Notice tone="error" text={`Ruxstar took this ${words.place} down. Appointments still to come are cancelled and refunded in full.`} /> : null}
      {booking.status === 'cancelled' && booking.reason ? <Notice text={booking.reason} /> : null}
      {booking.refunds.map((r) => (
        <Notice
          key={`${r.at}|${r.amount}`}
          tone="success"
          text={r.status === 'done' ? `${money(r.amount)} refunded to how you paid. Banks take up to 7 days to show it.` : `Refunding ${money(r.amount)}…`}
        />
      ))}

      <Section title="When" />
      <Facts>
        <Fact icon="calendar-outline" title={slotWhen(booking.startAt, booking.endAt)} detail={durationText(booking.minutes)} />
        <Fact icon="person-outline" title={staffText(booking.staff)} detail={booking.anyStaff ? `The ${words.place} picked whoever was free.` : null} />
        {booking.patient ? <Fact icon="medkit-outline" title={`For ${patientText(booking.patient)}`} detail={booking.patient.reason} /> : null}
        {booking.note ? <Fact icon="chatbox-outline" title="Your note" detail={booking.note} /> : null}
      </Facts>
      {booking.movedFrom ? <Text style={styles.muted}>{`You changed the time. It was ${dayText(booking.movedFrom)}, ${timeText(booking.movedFrom)}.`}</Text> : null}
      {confirmed && change && Date.parse(booking.startAt) > now && !moving ? (
        <>
          <Text style={styles.muted}>
            {change.allowed && change.until ? `You can change the time once, until ${dayText(change.until)}, ${timeText(change.until)} (India time).` : change.note}
          </Text>
          {change.allowed ? <PrimaryButton label="Change the time" variant="outline" onPress={() => setMoving(true)} /> : null}
        </>
      ) : null}
      {moving ? <MoveTime module={module} booking={booking} onMoved={reload} onClose={() => setMoving(false)} /> : null}
      <TextLink label="Get directions" onPress={() => Linking.openURL(mapsUrl({ address: booking.place.address, city: booking.place.city, point: booking.place.point }))} />
      <Text style={styles.muted}>{where}</Text>

      <Section title={booking.services.length === 1 ? words.Service : words.Services} />
      {booking.services.map((s) => (
        <View key={s.id} style={styles.line}>
          <Text style={styles.text}>{s.name}</Text>
          <Text style={styles.muted}>{`${durationText(s.minutes)} · ${money(s.price)}`}</Text>
        </View>
      ))}

      <View style={styles.summary}>
        <Text style={styles.label}>{`Appointment #${booking.orderNo}`}</Text>
        <Text style={styles.value}>
          {`${money(booking.price.total)}${unpaid ? ' to pay' : ''}${booking.price.platformFee ? `, including a ${money(booking.price.platformFee)} platform fee` : ''}`}
        </Text>
        {booking.price.discount ? <Text style={styles.label}>{`${money(booking.price.discount)} off${booking.coupon ? ` with ${booking.coupon.code}` : ''}`}</Text> : null}
        <Text style={styles.label}>{`By ${booking.business.name}`}</Text>
      </View>
      <OrderInvoices refs={booking.invoices} paymentOf={booking.id} />

      {booking.status !== 'cancelled' ? <RefundLine text={booking.refundRule} refundable /> : null}
      {booking.canCancel ? <TextLink muted label={unpaid || !back ? 'Cancel' : `Cancel and get ${money(back)} back`} onPress={() => setCancelling(true)} /> : null}
      {booking.canReview ? (
        <RateOrderCard
          order={{
            id: booking.id,
            name: booking.place.name,
            reviewUntil: booking.reviewUntil ?? null,
            api: reviewsOf(module),
            noun: 'appointment',
            ask: 'Rate this visit',
            placeholder: REVIEW_HINT[module],
          }}
        />
      ) : null}
      {failure ? <ErrorBanner message={failure} onRetry={reload} /> : null}

      <ConfirmSheet
        visible={cancelling}
        title="Cancel this appointment?"
        message={
          unpaid
            ? 'The time goes to someone else.'
            : back
              ? `The time is given up and ${money(back)} goes back to how you paid.`
              : `The time is given up. It’s too late for a refund by the ${words.place}’s rule.`
        }
        confirmLabel="Cancel appointment"
        loading={busy}
        onConfirm={() => void cancel()}
        onCancel={() => setCancelling(false)}
      />
    </ScreenContainer>
  );
}

/** One salon or clinic appointment: when and with whom, directions, paying, cancelling by the refund rule, invoices and a review. */
export function AppointmentScreen({ module }: { module: ApptModule }) {
  const token = useAuthToken();
  const { id, pay, fresh } = useLocalSearchParams<{ id: string; pay?: string; fresh?: string }>();
  const { data, loading, error, reload } = useAsyncResource(() => appointmentsOf(module).booking(token, id), `${module}|${id}`);
  useRefetchOnFocus(useCallback(() => reload(), [reload]));
  return data ? (
    <AppointmentView module={module} booking={data} reload={reload} openPay={pay === '1'} fresh={fresh === '1' || pay === '1'} />
  ) : (
    <ScreenContainer title="Appointment">
      <AsyncBoundary loading={loading} error={error} hasData={false} onRetry={reload} skeletonRows={4}>
        {null}
      </AsyncBoundary>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  yay: { flexDirection: 'row', gap: Spacing.two, alignItems: 'center', padding: Spacing.three, borderRadius: Radius.md, backgroundColor: 'rgba(52,199,89,0.12)' },
  yayText: { ...Typography.bodyStrong, fontSize: 15, color: Brand.text, flex: 1 },
  head: { flexDirection: 'row', gap: Spacing.three, alignItems: 'flex-start' },
  headText: { flex: 1, gap: 2 },
  title: { ...Typography.heading, color: Brand.text },
  muted: { ...Typography.caption, fontSize: 14, color: Brand.textMuted },
  text: { ...Typography.body, fontSize: 15, color: Brand.text },
  line: { gap: 2 },
  label: { ...Typography.caption, color: Brand.textMuted },
  summary: { gap: 4, padding: Spacing.three, borderRadius: Radius.lg, borderWidth: 1, borderColor: Brand.border },
  value: { ...Typography.body, fontSize: 15, color: Brand.text },
});
