import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { BookingBar, Legend, RefundLine } from '@/components/booking';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { Skeleton } from '@/components/ui/Skeleton';
import { ToggleRow } from '@/components/ui/ToggleRow';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { Card, Divider, Notice, PickCard, PriceLine, Section } from '@/features/coaching/components/Parts';
import { CheckoutCoupons } from '@/features/coupons/components/CheckoutCoupons';
import { couponState } from '@/features/coupons/lib/coupons';
import { dayText } from '@/features/events/lib/events';
import { errorText } from '@/features/events/lib/messages';
import { spanText } from '@/features/turf/lib/turf';
import { money } from '@/features/vendor/lib/pod';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { IdempotentAttempt } from '@/lib/api-client';
import { ApiError } from '@/lib/api-error';
import type { BoardState } from '@/lib/booking/board';
import { fromIst } from '@/lib/dates';
import { Feedback } from '@/lib/haptics';
import { HallsService } from '@/services/hall-service';
import type { HallBookBody, HallCalendar, HallOffers, HallPick, HallSession, HallsRules, ServicePick, VenueDetail } from '@/types/halls';
import { ServicePicker } from '../components/Services';
import { bookedServiceText, offersBareHall, pickedServices } from '../lib/services';
import { DayCell, MonthGrid, MonthHeader } from '../components/MonthGrid';
import { dayLook, freeSessions, monthRange, shiftMonth, type DayLook } from '../lib/calendar';
import { hallReturn } from '../lib/checkout';
import { guestsOf, guestsProblem } from '../lib/forms';
import { CHARGE_LABEL, DEPOSIT_RULE, capacityText, chargesOf, hallQuote, packageText, paymentSplit, priceFromText, refundTiers, SESSION_NAME, sessionStartAt } from '../lib/halls';

const NOTE_MAX = 500;
const HALL_ONLY = 'hall';
const LEGEND = ['free', 'few', 'booked', 'closed', 'selected'] as const;
const LOOK: Record<DayLook, { state: BoardState; note: string }> = {
  free: { state: 'free', note: 'every session free' },
  some: { state: 'few', note: 'some sessions free' },
  full: { state: 'booked', note: 'fully booked' },
  closed: { state: 'closed', note: 'not bookable' },
};

function Booking({ venue, rules, firstHall }: { venue: VenueDetail; rules: HallsRules; firstHall?: string }) {
  const router = useRouter();
  const token = useAuthToken();
  const halls = venue.hallList.filter((h) => h.status === 'live');
  const packages = venue.packages.filter((p) => p.status === 'live');
  const addOns = venue.addOns.filter((a) => a.status === 'live');
  const [now] = useState(() => Date.now());
  const range = monthRange(rules.bookAheadDays, now);
  const [hallId, setHallId] = useState(() => (halls.some((h) => h.id === firstHall) ? firstHall! : halls.length === 1 ? halls[0]!.id : null));
  const [month, setMonth] = useState(range.first);
  const [day, setDay] = useState<string | null>(null);
  const [session, setSession] = useState<HallSession | null>(null);
  const [packageId, setPackageId] = useState(() => (offersBareHall(packages) ? HALL_ONLY : packages.find((p) => p.kind === 'hall_only')!.id));
  const [servicePicks, setServicePicks] = useState<ServicePick[]>([]);
  const [guestsText, setGuestsText] = useState('');
  const [addOnIds, setAddOnIds] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [code, setCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const attempt = useRef(new IdempotentAttempt());

  const hall = halls.find((h) => h.id === hallId) ?? null;
  const calendarKey = hall ? `${hall.id}|${month}` : 'none';
  const calendar = useAsyncResource<{ key: string; data: HallCalendar | null }>(
    () => (hall ? HallsService.calendar(token, hall.id, month).then((data) => ({ key: calendarKey, data })) : Promise.resolve({ key: calendarKey, data: null })),
    calendarKey,
  );
  const shown = calendar.data?.key === calendarKey ? calendar.data.data : undefined;
  const calendarDay = day ? shown?.days.find((d) => d.date === day) : undefined;
  const sessions = calendarDay?.sessions ?? [];
  const pickedSession = freeSessions(calendarDay).find((s) => s.session === session) ?? null;

  const pkg = packages.find((p) => p.id === packageId) ?? null;
  const catering = pkg?.kind === 'catering';
  const guestsError = hall ? guestsProblem(guestsText, catering, hall.floating) : null;
  const guests = guestsOf(guestsText);
  const services = pickedServices(pkg, servicePicks);
  const pickPackage = (next: string) => {
    setPackageId(next);
    setServicePicks([]);
  };
  const ready = !!hall && !!day && !!pickedSession && !guestsError;

  const pick: HallPick | null = ready
    ? {
        date: day!,
        session: pickedSession!.session,
        ...(pkg ? { packageId: pkg.id } : {}),
        ...(guests ? { guests } : {}),
        ...(addOnIds.length ? { addOnIds } : {}),
        ...(services.length ? { services: services.map(({ id, by }) => ({ id, by })) } : {}),
      }
    : null;
  const offersKey = pick && hall ? `${hall.id}|${JSON.stringify(pick)}|${code ?? ''}` : 'none';
  const offers = useAsyncResource<{ key: string; result: HallOffers | null }>(
    () =>
      pick && hall
        ? HallsService.offers(token, hall.id, { ...pick, ...(code ? { code } : {}) }).then((result) => ({ key: offersKey, result }))
        : Promise.resolve({ key: offersKey, result: null }),
    offersKey,
  );
  const offersNow = offers.data?.key === offersKey ? offers.data.result : undefined;
  const coupon = couponState(offersNow, code, 'Venue');
  const checkingCoupon = !!code && !!pick && offers.data?.key !== offersKey && !offers.error;
  const couponProblem = coupon.problem ?? (code && offers.error && offers.data?.key !== offersKey ? errorText(offers.error) : null);

  const pickedAddOns = addOns.filter((a) => addOnIds.includes(a.id));
  const quote = hallQuote({ hallPrice: pickedSession?.price ?? 0, pkg, guests, addOns: pickedAddOns, services, charges: venue.charges, discount: coupon.discount, platformFee: venue.platformFee });
  const startAt = day && pickedSession ? sessionStartAt(day, pickedSession.start) : null;
  const split = startAt ? paymentSplit(quote, venue.terms, startAt) : null;
  const deposit = venue.deposit ?? 0;
  /** The deposit goes with the last payment, so with this one when there is no balance. */
  const payNow = split ? split.now + (split.later ? 0 : deposit) : 0;

  const reset = () => {
    setFailure(null);
  };
  const pickHall = (next: string) => {
    setHallId(next);
    setDay(null);
    setSession(null);
    reset();
  };
  const pickDay = (next: string) => {
    setDay(next);
    setSession(null);
    reset();
  };
  const shiftBy = (n: number) => {
    setMonth((m) => shiftMonth(m, n));
    setDay(null);
    setSession(null);
  };
  const toggleAddOn = (id: string, on: boolean) => setAddOnIds((ids) => (on ? [...ids, id] : ids.filter((x) => x !== id)));
  const applyCode = (next: string) => (next === code ? offers.reload() : setCode(next));

  const book = async () => {
    if (!pick || !hall) return;
    setBusy(true);
    setFailure(null);
    const body: HallBookBody = {
      ...pick,
      ...(note.trim() ? { note: note.trim() } : {}),
      ...(coupon.applied ? { coupon: coupon.applied.code } : {}),
      returnTo: hallReturn(),
    };
    try {
      const { booking, checkoutUrl } = await HallsService.book(token, hall.id, body, { idempotencyKey: attempt.current.keyFor([hall.id, body]) });
      attempt.current.settle();
      Feedback.success();
      router.replace({ pathname: '/(customer)/halls/booking/[id]', params: { id: booking.id, ...(checkoutUrl ? { pay: '1' } : { fresh: '1' }) } });
    } catch (err) {
      Feedback.error();
      if (err instanceof ApiError && err.code === 'COUPON_INVALID') {
        setCode(null);
        setFailure(`${err.message} We took the coupon off, so the total is ${money(quote.total + quote.discount)} now.`);
      } else {
        setFailure(errorText(err));
        if (err instanceof ApiError && err.status === 409) calendar.reload();
      }
      // A booking that timed out may have gone through; trying again with the same key returns it instead of holding the date twice.
      attempt.current.settle(err);
    } finally {
      setBusy(false);
    }
  };

  const footer = (
    <BookingBar
      summary={day && pickedSession ? `${dayText(fromIst(day, '12:00'))} · ${SESSION_NAME[pickedSession.session]}${split?.later ? ' · advance' : ''}` : ''}
      total={payNow}
      onPay={book}
      payLabel={split?.later ? 'Pay advance' : 'Pay'}
      placeholder={!hall ? 'Pick a hall to book' : !day ? 'Pick a date' : 'Pick a session'}
      loading={busy}
      disabled={!ready || checkingCoupon}
    />
  );

  if (!halls.length) {
    return (
      <ScreenContainer title={venue.name}>
        <Notice tone="warning" text="No hall here is taking bookings right now. Check back soon." />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer title={venue.name} footer={footer}>
      {halls.length > 1 ? (
        <>
          <Section title="Hall" />
          <View style={styles.picks}>
            {halls.map((h) => (
              <PickCard
                key={h.id}
                title={h.name}
                lines={[capacityText(h)]}
                right={priceFromText(h.sessions.length ? Math.min(...h.sessions.map((s) => Math.min(s.price, s.weekendPrice ?? s.price))) : null)}
                picked={h.id === hallId}
                onPress={() => pickHall(h.id)}
              />
            ))}
          </View>
        </>
      ) : null}

      {hall ? (
        <>
          <Section title="Date" />
          <MonthHeader month={month} canPrev={month > range.first} canNext={month < range.last} onShift={shiftBy} />
          {!shown && !calendar.error ? (
            <Skeleton height={280} radius={12} />
          ) : calendar.error && !shown ? (
            <ErrorBanner message={errorText(calendar.error)} onRetry={calendar.reload} />
          ) : (
            <>
              <MonthGrid
                month={month}
                renderDay={(d) => {
                  const look = LOOK[dayLook(shown?.days.find((x) => x.date === d))];
                  const picked = d === day;
                  const pickable = look.state === 'free' || look.state === 'few';
                  return (
                    <DayCell day={d} state={picked ? 'selected' : look.state} note={picked ? 'picked' : look.note} onPress={pickable ? () => pickDay(d) : undefined} />
                  );
                }}
              />
              <Legend items={LEGEND} />
            </>
          )}
        </>
      ) : null}

      {hall && day && calendarDay ? (
        <>
          <Section title="Session" />
          <View style={styles.picks}>
            {sessions.map((s) => (
              <PickCard
                key={s.session}
                title={SESSION_NAME[s.session]}
                lines={[spanText(s.start, s.end), ...(s.weekend ? ['Weekend price'] : [])]}
                right={money(s.price)}
                picked={s.session === session && s.free}
                disabled={!s.free}
                note={s.free ? null : 'Taken'}
                onPress={() => setSession(s.session)}
              />
            ))}
          </View>
        </>
      ) : null}

      {pickedSession ? (
        <>
          <Section title="Package" />
          <View style={styles.picks}>
            {offersBareHall(packages) ? <PickCard title="Hall Only" lines={['The hall alone, no food']} picked={!pkg} onPress={() => pickPackage(HALL_ONLY)} /> : null}
            {packages.map((p) => (
              <PickCard key={p.id} title={p.name} lines={[packageText(p), ...(p.menu ? [p.menu] : [])]} picked={p.id === packageId} onPress={() => pickPackage(p.id)} />
            ))}
          </View>

          <InputField
            label={catering ? 'Guests' : 'Guests (optional)'}
            value={guestsText}
            onChangeText={(t) => setGuestsText(t.replace(/\D/g, '').slice(0, 6))}
            keyboardType="number-pad"
            placeholder={`Up to ${hall!.floating}`}
            hint={catering && pkg?.minPlates ? `At least ${pkg.minPlates} plates are charged.` : `${hall!.name} takes up to ${hall!.floating} guests.`}
            error={guestsText || catering ? (guestsError ?? undefined) : undefined}
          />

          {pkg ? <ServicePicker pkg={pkg} picks={servicePicks} onChange={setServicePicks} /> : null}

          {addOns.length ? (
            <>
              <Section title="Add-ons" />
              {addOns.map((a) => (
                <ToggleRow key={a.id} title={`${a.name} · ${money(a.price)}`} subtitle={a.description ?? undefined} value={addOnIds.includes(a.id)} onValueChange={(on) => toggleAddOn(a.id, on)} />
              ))}
            </>
          ) : null}

          <InputField
            label="Note for the venue (optional)"
            value={note}
            onChangeText={setNote}
            multiline
            maxLength={NOTE_MAX}
            showCount
            placeholder="The occasion, timings, anything to know"
          />
        </>
      ) : null}

      {ready && split ? (
        <>
          <Section title="Pay" />
          <CheckoutCoupons
            offers={offersNow?.offers ?? null}
            applied={coupon.applied}
            discount={coupon.discount}
            problem={couponProblem}
            onApply={applyCode}
            onRemove={() => setCode(null)}
            owner="Venue"
          />
          <Card>
            <PriceLine label={`${hall!.name}, ${SESSION_NAME[pickedSession!.session].toLowerCase()}`} amount={quote.hall} />
            {pkg && catering ? <PriceLine label={`${pkg.name}, ${quote.plates} × ${money(pkg.platePrice ?? 0)}`} amount={quote.catering} /> : null}
            {pickedAddOns.map((a) => (
              <PriceLine key={a.id} label={a.name} amount={a.price} />
            ))}
            {services.map((s) => (
              <PriceLine key={s.id} label={bookedServiceText(s)} amount={s.price} />
            ))}
            {chargesOf(venue.charges).map((c) => (
              <PriceLine key={c.kind} label={CHARGE_LABEL[c.kind]} amount={c.price} />
            ))}
            {quote.discount && coupon.applied ? <PriceLine label={`Coupon ${coupon.applied.code}`} amount={quote.discount} minus /> : null}
            {quote.platformFee ? <PriceLine label="Platform fee" amount={quote.platformFee} /> : null}
            <Divider />
            <PriceLine label="Total" amount={quote.total} strong />
            {split.later ? (
              <>
                <Divider />
                <PriceLine label={`Advance now (${venue.terms.advancePercent}% and the fee)`} amount={split.now} strong />
                <PriceLine label={`Balance by ${dayText(split.dueAt!)}`} amount={split.later} />
              </>
            ) : null}
            {deposit ? <PriceLine label={split.later ? 'Refundable deposit, with the balance' : 'Refundable deposit, paid now'} amount={deposit} /> : null}
          </Card>
          <Text style={styles.small}>
            {split.later
              ? `You pay the advance now and the balance online by ${dayText(split.dueAt!)}. If it isn’t paid by then, the venue may cancel.`
              : venue.terms.advancePercent < 100
                ? 'Your event is close, so the whole amount is paid now.'
                : 'This venue takes the whole amount when you book.'}
          </Text>
          {deposit ? <Text style={styles.small}>{`The deposit is refundable. ${DEPOSIT_RULE}`}</Text> : null}
          <RefundLine tiers={refundTiers(venue.refunds)} what="the event" />
          <Text style={styles.small}>{`You’ll pay on Cashfree’s secure page. The date is held for ${rules.holdMinutes} minutes while you pay.`}</Text>
        </>
      ) : null}

      {failure ? <ErrorBanner message={failure} /> : null}
    </ScreenContainer>
  );
}

/** Booking a hall: the hall, a date on its month calendar, a session, a package with guests, add-ons, a coupon, then the advance on Cashfree. */
export function BookHallScreen() {
  const token = useAuthToken();
  const { id, hall } = useLocalSearchParams<{ id: string; hall?: string }>();
  const venue = useAsyncResource(() => HallsService.get(token, id), id);
  const rules = useAsyncResource(() => HallsService.rules(token), 'halls-rules');

  return venue.data && rules.data ? (
    <Booking venue={venue.data} rules={rules.data} firstHall={hall} />
  ) : (
    <ScreenContainer title="Book a hall">
      <AsyncBoundary
        loading={venue.loading || rules.loading}
        error={venue.error ?? rules.error}
        hasData={false}
        onRetry={() => {
          venue.reload();
          rules.reload();
        }}
        skeletonRows={4}
      >
        {null}
      </AsyncBoundary>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  picks: { gap: Spacing.two },
  small: { ...Typography.caption, color: Brand.textMuted },
});
