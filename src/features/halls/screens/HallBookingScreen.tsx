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
import { Card, Divider, Fact, Facts, Notice, PriceLine, Section } from '@/features/coaching/components/Parts';
import { dayText, timeText } from '@/features/events/lib/events';
import { errorText } from '@/features/events/lib/messages';
import { OrderInvoices } from '@/features/invoices/components/OrderInvoices';
import { RateOrderCard } from '@/features/reviews/components/RateOrderCard';
import { mapsUrl } from '@/features/turf/lib/turf';
import { money } from '@/features/vendor/lib/pod';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { withActionKey } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { HallsService } from '@/services/hall-service';
import { reviewsOf } from '@/services/review-service';
import type { HallBooking } from '@/types/halls';
import { hallReturn, openHallCheckout } from '../lib/checkout';
import { balanceText, BOOKING_STATUS, bookingState, bookingWhen, cancelRefundText, CHARGE_LABEL, depositText, firstPayment, FOOD, PAYMENT_KIND } from '../lib/halls';
import { bookedServiceText } from '../lib/services';
import { PendingPayment, useWhilePending } from '@/components/ui/PendingPayment';

/** What the booking cost, what has been paid and what is left. */
export function HallMoney({ booking }: { booking: Pick<HallBooking, 'price' | 'package' | 'addOns' | 'services' | 'coupon' | 'payment' | 'payments' | 'status' | 'charges' | 'deposit'> }) {
  const { price, payment } = booking;
  const pkg = booking.package;
  const paid = booking.payments.filter((p) => p.paidAt);
  const due = booking.deposit?.state === 'due' ? 'Balance and deposit' : 'Balance';
  return (
    <Card>
      <PriceLine label="Hall" amount={price.hall} />
      {pkg && pkg.kind === 'catering' ? <PriceLine label={`${pkg.name}, ${pkg.plates} × ${money(pkg.platePrice ?? 0)}`} amount={price.catering} /> : null}
      {booking.addOns.map((a) => (
        <PriceLine key={a.id} label={a.name} amount={a.price} />
      ))}
      {booking.services.map((s) => (
        <PriceLine key={s.id} label={bookedServiceText(s)} amount={s.price} />
      ))}
      {(booking.charges ?? []).map((c) => (
        <PriceLine key={c.kind} label={CHARGE_LABEL[c.kind]} amount={c.price} />
      ))}
      {price.discount ? <PriceLine label={booking.coupon ? `Coupon ${booking.coupon.code}` : 'Discount'} amount={price.discount} minus /> : null}
      {price.platformFee ? <PriceLine label="Platform fee" amount={price.platformFee} /> : null}
      <Divider />
      <PriceLine label="Total" amount={price.total} strong />
      {booking.deposit ? <PriceLine label="Refundable deposit" amount={booking.deposit.amount} /> : null}
      {paid.length ? <Divider /> : null}
      {paid.map((p) => (
        <PriceLine key={`${p.kind}|${p.paidAt}`} label={`${PAYMENT_KIND[p.kind]} paid ${dayText(p.paidAt!)}`} amount={p.amount} />
      ))}
      {booking.status === 'confirmed' && payment.due > 0 ? (
        <PriceLine label={payment.balanceDueAt ? `${due} due by ${dayText(payment.balanceDueAt)}` : `${due} due`} amount={payment.due} strong />
      ) : null}
    </Card>
  );
}

function BookingView({ booking, reload, openPay, fresh }: { booking: HallBooking; reload: () => void; openPay: boolean; fresh: boolean }) {
  const router = useRouter();
  const token = useAuthToken();
  const [paying, setPaying] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const opened = useRef(false);
  const status = BOOKING_STATUS[booking.status];
  const unpaid = booking.status === 'awaiting_payment';
  const pending = !!booking.paymentPending;
  useWhilePending(pending, reload);
  const confirmed = booking.status === 'confirmed';
  const state = bookingState(booking, 'customer');
  const owing = balanceText(booking.payment, booking.deposit);

  const pay = useCallback(async () => {
    setPaying(true);
    setFailure(null);
    try {
      const { checkoutUrl } = await HallsService.pay(token, booking.id, hallReturn());
      await openHallCheckout(checkoutUrl);
    } catch (err) {
      setFailure(errorText(err));
    } finally {
      setPaying(false);
      reload();
    }
  }, [token, booking.id, reload]);

  const payBalance = async () => {
    setPaying(true);
    setFailure(null);
    try {
      const { checkoutUrl } = await withActionKey('hall-balance', { id: booking.id }, (idempotencyKey) =>
        HallsService.payBalance(token, booking.id, hallReturn(), { idempotencyKey }),
      );
      await openHallCheckout(checkoutUrl);
    } catch (err) {
      setFailure(errorText(err));
    } finally {
      setPaying(false);
      reload();
    }
  };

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
      await withActionKey('hall-cancel', { id: booking.id }, (idempotencyKey) => HallsService.cancel(token, booking.id, { idempotencyKey }));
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

  const back = booking.refundIfCancelled?.amount ?? 0;
  const footer = pending ? null : unpaid ? (
    <PrimaryButton label={`Pay ${money(firstPayment(booking))}`} loading={paying} onPress={pay} />
  ) : booking.canPayBalance ? (
    <PrimaryButton label={`Pay the balance${booking.deposit?.state === 'due' ? ' and deposit' : ''}, ${money(booking.payment.due)}`} loading={paying} onPress={() => void payBalance()} />
  ) : null;
  const where = `${booking.venue.address}, ${booking.venue.city}`;

  return (
    <ScreenContainer title="Hall booking" footer={footer}>
      {fresh && confirmed ? (
        <View style={styles.yay}>
          <Ionicons name="checkmark-circle" size={22} color={Brand.success} />
          <Text style={styles.yayText}>{booking.payment.due > 0 ? 'You’re booked. The date is yours.' : 'You’re booked and paid up. Have a great event!'}</Text>
        </View>
      ) : null}

      <View style={styles.head}>
        <View style={styles.headText}>
          <Text style={styles.title} accessibilityRole="link" onPress={() => router.push({ pathname: '/(customer)/halls/[id]', params: { id: booking.venue.id } })}>
            {booking.venue.name}
          </Text>
          <Text style={styles.muted}>{booking.hall.name}</Text>
          {state ? <Text style={styles.muted}>{state}</Text> : null}
        </View>
        <Badge label={status.label} tone={status.tone} />
      </View>

      {pending ? <PendingPayment /> : null}
      {unpaid && !pending && booking.payBy ? <Notice tone="warning" text={`Pay the advance by ${timeText(booking.payBy)} or the date goes back.`} /> : null}
      {confirmed && owing ? <Notice tone={booking.payment.overdue ? 'error' : 'info'} text={booking.payment.overdue ? `${owing}. Pay it now or the venue may cancel.` : `${owing}.`} /> : null}
      {booking.venue.removed ? <Notice tone="error" text="Ruxstar took this venue down. Bookings still to come are cancelled and refunded in full." /> : null}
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
        {booking.note ? <Fact icon="chatbox-outline" title="Your note" detail={booking.note} /> : null}
      </Facts>
      <TextLink label="Get directions" onPress={() => Linking.openURL(mapsUrl({ address: booking.venue.address, city: booking.venue.city, point: booking.venue.point }))} />
      <Text style={styles.muted}>{where}</Text>

      <Section title={`Booking #${booking.orderNo}`} />
      <HallMoney booking={booking} />
      {booking.deposit ? <Notice text={`Deposit: ${depositText(booking.deposit, 'customer')}`} /> : null}
      <Text style={styles.muted}>{`By ${booking.business.name}`}</Text>
      <OrderInvoices refs={booking.invoices} paymentOf={booking.id} />

      {booking.status !== 'cancelled' ? <RefundLine text={booking.refundRule} refundable /> : null}
      {booking.canCancel ? <TextLink muted label={unpaid || !back ? 'Cancel' : `Cancel and get ${money(back)} back`} onPress={() => setCancelling(true)} /> : null}
      {booking.canReview ? (
        <RateOrderCard
          order={{
            id: booking.id,
            name: booking.venue.name,
            reviewUntil: booking.reviewUntil ?? null,
            api: reviewsOf('halls'),
            noun: 'booking',
            ask: 'Rate this venue',
            placeholder: 'The hall, the food, the staff, how it all went',
          }}
        />
      ) : null}
      {failure ? <ErrorBanner message={failure} onRetry={reload} /> : null}

      <ConfirmSheet
        visible={cancelling}
        title="Cancel this booking?"
        message={unpaid ? cancelRefundText(booking) : `The date is given up. ${cancelRefundText(booking)}`}
        confirmLabel="Cancel booking"
        loading={busy}
        onConfirm={() => void cancel()}
        onCancel={() => setCancelling(false)}
      />
    </ScreenContainer>
  );
}

/** One hall booking: when and what, directions, paying the advance and the balance, cancelling by the refund rule, invoices and a review. */
export function HallBookingScreen() {
  const token = useAuthToken();
  const { id, pay, fresh } = useLocalSearchParams<{ id: string; pay?: string; fresh?: string }>();
  const { data, loading, error, reload } = useAsyncResource(() => HallsService.booking(token, id), id);
  useRefetchOnFocus(useCallback(() => reload(), [reload]));
  return data ? (
    <BookingView booking={data} reload={reload} openPay={pay === '1'} fresh={fresh === '1' || pay === '1'} />
  ) : (
    <ScreenContainer title="Hall booking">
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
});
