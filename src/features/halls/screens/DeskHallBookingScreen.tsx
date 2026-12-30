import { useCallback, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { Badge } from '@/components/ui/Badge';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { ReasonSheet } from '@/components/ui/ReasonSheet';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { Fact, Facts, Notice, Section } from '@/features/coaching/components/Parts';
import { dayText } from '@/features/events/lib/events';
import { errorText } from '@/features/events/lib/messages';
import { deskCan } from '@/features/turf/lib/turf';
import { money } from '@/features/vendor/lib/pod';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { withActionKey } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { HallDeskService } from '@/services/hall-service';
import type { DeskHallBooking, DeskVenue } from '@/types/halls';
import { DamageForm } from '../components/DamageForm';
import { BOOKING_STATUS, FOOD, balanceText, bookingState, bookingWhen, depositText } from '../lib/halls';
import { bookedServiceText } from '../lib/services';
import { HallMoney } from './HallBookingScreen';

type Asking = 'cancel' | 'unpaid' | null;

function BookingView({ booking, venue, reload }: { booking: DeskHallBooking; venue: DeskVenue | null; reload: () => void }) {
  const token = useAuthToken();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [asking, setAsking] = useState<Asking>(null);
  const status = BOOKING_STATUS[booking.status];
  const state = bookingState(booking, 'desk');
  const owing = booking.status === 'confirmed' ? balanceText(booking.payment, booking.deposit) : null;
  const mayCancel = deskCan(venue, 'halls.cancel');

  const cancel = async (reason: string) => {
    const unpaid = asking === 'unpaid';
    setBusy(true);
    setFailure(null);
    try {
      await withActionKey(unpaid ? 'hall-desk-cancel-unpaid' : 'hall-desk-cancel', { id: booking.id, reason }, (idempotencyKey) =>
        unpaid ? HallDeskService.cancelUnpaid(token, booking.id, reason, { idempotencyKey }) : HallDeskService.cancel(token, booking.id, reason, { idempotencyKey }),
      );
      Feedback.success();
      setAsking(null);
      reload();
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const claim = async (body: { amount: number; reason: string }) => {
    setBusy(true);
    setFailure(null);
    try {
      await withActionKey('hall-deposit-claim', { id: booking.id, ...body }, (idempotencyKey) => HallDeskService.claimDeposit(token, booking.id, body, { idempotencyKey }));
      Feedback.success();
      reload();
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
    } finally {
      setBusy(false);
    }
  };
  const claiming = mayCancel && !!booking.canClaimDeposit && !!booking.deposit;

  return (
    <ScreenContainer title={`Booking #${booking.orderNo}`}>
      <View style={styles.head}>
        <View style={styles.headText}>
          <Text style={styles.title}>{booking.customer.name}</Text>
          <Text style={styles.muted}>{booking.hall.name}</Text>
          {state ? <Text style={styles.muted}>{state}</Text> : null}
        </View>
        <Badge label={status.label} tone={status.tone} />
      </View>
      {booking.customer.phone ? <TextLink label={`Call ${booking.customer.phone}`} onPress={() => Linking.openURL(`tel:${booking.customer.phone}`)} /> : null}
      {booking.status === 'awaiting_payment' ? <Notice tone="warning" text="The customer is paying the advance. The date frees up if they don’t pay in time." /> : null}
      {owing ? (
        <Notice
          tone={booking.payment.overdue ? 'error' : 'info'}
          text={booking.payment.overdue ? `${owing}. You can cancel it and the customer gets back what their refund rule gives today.` : `${owing}.`}
        />
      ) : null}
      {booking.status === 'cancelled' && booking.reason ? <Notice text={booking.reason} /> : null}
      {booking.refunds.map((r) => (
        <Notice key={`${r.at}|${r.amount}`} tone="success" text={`${money(r.amount)} ${r.status === 'done' ? 'refunded' : 'being refunded'}: ${r.reason}`} />
      ))}

      <Section title="The event" />
      <Facts>
        <Fact icon="calendar-outline" title={bookingWhen(booking)} />
        {booking.guests ? <Fact icon="people-outline" title={`${booking.guests} guests`} /> : null}
        {booking.package ? (
          <Fact
            icon="restaurant-outline"
            title={booking.package.name}
            detail={[booking.package.food ? FOOD[booking.package.food] : null, booking.package.kind === 'catering' ? `${booking.package.plates} plates` : 'Hall Only', booking.package.menu]
              .filter(Boolean)
              .join(' · ')}
          />
        ) : (
          <Fact icon="business-outline" title="Hall Only" />
        )}
        {booking.addOns.length ? <Fact icon="add-circle-outline" title="Add-ons" detail={booking.addOns.map((a) => a.name).join(', ')} /> : null}
        {booking.services.length ? <Fact icon="musical-notes-outline" title="Services" detail={`${booking.services.map(bookedServiceText).join('\n')}${booking.services.some((s) => s.by === 'outside') ? '\nThe outside provider bills separately.' : ''}`} /> : null}
        {booking.note ? <Fact icon="chatbox-outline" title="Note from the customer" detail={booking.note} /> : null}
      </Facts>

      <Section title="Money" />
      <HallMoney booking={booking} />
      <View style={styles.summary}>
        {booking.payment.balanceDueAt && booking.payment.balance && booking.payment.due > 0 ? (
          <Text style={styles.label}>{`Balance of ${money(booking.payment.balance)} due by ${dayText(booking.payment.balanceDueAt)}`}</Text>
        ) : null}
        <Text style={styles.value}>{`Your share ${money(booking.vendorShare)}`}</Text>
      </View>

      {booking.deposit ? <Notice text={`Deposit: ${depositText(booking.deposit, 'desk')}`} /> : null}
      {claiming ? <DamageForm most={booking.deposit!.amount} loading={busy} failure={asking ? null : failure} onSend={(body) => void claim(body)} /> : null}

      {failure && !asking && !claiming ? <ErrorBanner message={failure} onRetry={reload} /> : null}
      {mayCancel && booking.canCancelUnpaid ? <TextLink muted label="Cancel for the unpaid balance" onPress={() => setAsking('unpaid')} /> : null}
      {mayCancel && booking.canCancel ? <TextLink muted label="Cancel, refund in full" onPress={() => setAsking('cancel')} /> : null}

      <ReasonSheet
        visible={!!asking}
        title={asking === 'unpaid' ? 'Cancel for the unpaid balance?' : 'Cancel and refund?'}
        message={
          asking === 'unpaid'
            ? `The balance wasn’t paid in time. ${booking.customer.name} gets back what their refund rule gives today and sees your reason. The date opens up again.`
            : `${booking.customer.name} gets back everything they paid, platform fee included${booking.deposit?.state === 'held' ? ', and the deposit' : ''}, and sees your reason. The date opens up again.`
        }
        prompt="Why are you cancelling?"
        placeholder={asking === 'unpaid' ? 'Like “The balance wasn’t paid after two reminders”' : 'Like “The hall is under repair that week”'}
        confirmLabel="Cancel booking"
        loading={busy}
        failure={failure}
        onConfirm={(reason) => void cancel(reason)}
        onCancel={() => setAsking(null)}
      />
    </ScreenContainer>
  );
}

/** One hall booking, for its desk: the customer, the event, money and cancelling, in full or for an overdue balance. */
export function DeskHallBookingScreen() {
  const token = useAuthToken();
  const { id } = useLocalSearchParams<{ id: string }>();
  const booking = useAsyncResource(() => HallDeskService.booking(token, id), `hall-booking|${id}`);
  const venues = useAsyncResource(() => HallDeskService.venues(token), 'hall-desk');
  const reloadBooking = booking.reload;
  useRefetchOnFocus(useCallback(() => reloadBooking(), [reloadBooking]));
  const venue = venues.data?.find((v) => v.id === booking.data?.venue.id) ?? null;
  return booking.data ? (
    <BookingView booking={booking.data} venue={venue} reload={booking.reload} />
  ) : (
    <ScreenContainer title="Booking">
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
  label: { ...Typography.caption, color: Brand.textMuted },
  value: { ...Typography.bodyStrong, fontSize: 15, color: Brand.text },
  summary: { gap: 4, padding: Spacing.three, borderRadius: Radius.lg, borderWidth: 1, borderColor: Brand.border },
});
