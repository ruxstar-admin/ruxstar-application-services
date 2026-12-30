import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { BookingBar, DateStrip, Legend, RefundLine } from '@/components/booking';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { Skeleton } from '@/components/ui/Skeleton';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { Card, Divider, Notice, PickCard, PriceLine, Section } from '@/features/coaching/components/Parts';
import { CheckoutCoupons } from '@/features/coupons/components/CheckoutCoupons';
import { couponState } from '@/features/coupons/lib/coupons';
import { errorText } from '@/features/events/lib/messages';
import { closedWeekdays, refundTiers, slotWhen } from '@/features/turf/lib/turf';
import { money } from '@/features/vendor/lib/pod';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { IdempotentAttempt } from '@/lib/api-client';
import { ApiError } from '@/lib/api-error';
import { istDayKey } from '@/lib/booking/days';
import { Feedback } from '@/lib/haptics';
import { appointmentsOf } from '@/services/appointment-service';
import { useAuthStore } from '@/stores/auth-store';
import type { ApptBookBody, ApptModule, ApptOffers, ApptRules, DayTimes, PlaceDetail } from '@/types/appointments';
import { PatientForm } from '../components/PatientForm';
import { ServicePicker } from '../components/ServicePicker';
import { TimeGrid } from '../components/TimeGrid';
import { WORDS, ableStaff, apptPrice, durationText, noTimesText, timesOf } from '../lib/appointments';
import { apptReturn } from '../lib/checkout';
import { emptyPatient, patientErrors, toPatient, type PatientDraft } from '../lib/forms';

const ANYONE = 'any';
const LEGEND = ['free', 'selected', 'booked'] as const;
const NOTE_MAX = 300;

function Booking({ module, place, rules, firstService }: { module: ApptModule; place: PlaceDetail; rules: ApptRules; firstService?: string }) {
  const router = useRouter();
  const token = useAuthToken();
  const myName = useAuthStore((s) => s.name) ?? '';
  const words = WORDS[module];
  const api = appointmentsOf(module);
  const services = place.serviceList.filter((s) => s.status === 'live');
  const [serviceIds, setServiceIds] = useState<string[]>(() =>
    services.some((s) => s.id === firstService) ? [firstService!] : services.length === 1 ? [services[0]!.id] : [],
  );
  const [staffPick, setStaffPick] = useState(ANYONE);
  const [day, setDay] = useState(() => istDayKey(Date.now()));
  const [startAt, setStartAt] = useState<string | null>(null);
  const [patient, setPatient] = useState<PatientDraft>(() => emptyPatient(myName));
  const [note, setNote] = useState('');
  const [code, setCode] = useState<string | null>(null);
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const attempt = useRef(new IdempotentAttempt());

  const picked = serviceIds.flatMap((id) => services.filter((s) => s.id === id));
  const able = ableStaff(place.staffList, picked);
  const staffId = able.some((p) => p.id === staffPick) ? staffPick : ANYONE;
  const minutes = picked.reduce((sum, s) => sum + s.minutes, 0);
  const items = picked.reduce((sum, s) => sum + s.price, 0);

  const timesKey = picked.length ? `${day}|${serviceIds.join(',')}|${staffId}` : 'none';
  const dayTimes = useAsyncResource<{ key: string; day: DayTimes | null }>(
    () =>
      picked.length
        ? api.times(token, place.id, day, serviceIds, staffId === ANYONE ? undefined : staffId).then((d) => ({ key: timesKey, day: d }))
        : Promise.resolve({ key: timesKey, day: null }),
    timesKey,
  );
  const today = dayTimes.data?.key === timesKey ? dayTimes.data.day : undefined;
  const times = timesOf(today);
  const time = times.find((t) => t.startAt === startAt && t.free) ?? null;

  const canPrice = picked.length > 0 && !!time;
  const offersKey = picked.length ? `${serviceIds.join(',')}|${code ?? ''}` : 'none';
  const offers = useAsyncResource<{ key: string; result: ApptOffers | null }>(
    () =>
      picked.length
        ? api.offers(token, place.id, { serviceIds, ...(code ? { code } : {}) }).then((result) => ({ key: offersKey, result }))
        : Promise.resolve({ key: offersKey, result: null }),
    offersKey,
  );
  const offersNow = offers.data?.key === offersKey ? offers.data.result : undefined;
  const coupon = couponState(offersNow, code, words.Place);
  const checkingCoupon = !!code && picked.length > 0 && offers.data?.key !== offersKey && !offers.error;
  const couponProblem = coupon.problem ?? (code && offers.error && offers.data?.key !== offersKey ? errorText(offers.error) : null);
  const price = apptPrice({ items, platformFee: place.platformFee, discount: coupon.discount });
  const patientErrs = module === 'clinic' ? patientErrors(patient) : {};

  const pickServices = (next: string[]) => {
    setServiceIds(next);
    setStartAt(null);
    setFailure(null);
  };
  const pickDay = (next: string) => {
    setDay(next);
    setStartAt(null);
    setFailure(null);
  };
  const pickStaff = (next: string) => {
    setStaffPick(next);
    setStartAt(null);
  };
  const applyCode = (next: string) => (next === code ? offers.reload() : setCode(next));

  const book = async () => {
    if (!time) return;
    if (Object.keys(patientErrs).length) {
      setShown(true);
      Feedback.error();
      return;
    }
    setBusy(true);
    setFailure(null);
    const body: ApptBookBody = {
      serviceIds,
      ...(staffId !== ANYONE ? { staffId } : {}),
      startAt: time.startAt,
      ...(note.trim() ? { note: note.trim() } : {}),
      ...(module === 'clinic' ? { patient: toPatient(patient) } : {}),
      ...(coupon.applied ? { coupon: coupon.applied.code } : {}),
      returnTo: apptReturn(module),
    };
    try {
      const { booking, checkoutUrl } = await api.book(token, place.id, body, { idempotencyKey: attempt.current.keyFor([place.id, body]) });
      attempt.current.settle();
      Feedback.success();
      router.replace({ pathname: '/(customer)/appointments/[module]/booking/[id]', params: { module, id: booking.id, ...(checkoutUrl ? { pay: '1' } : { fresh: '1' }) } });
    } catch (err) {
      Feedback.error();
      if (err instanceof ApiError && err.code === 'COUPON_INVALID') {
        setCode(null);
        const full = apptPrice({ items, platformFee: place.platformFee });
        setFailure(`${err.message} We took the coupon off, so the total is ${money(full.total)} now.`);
      } else {
        setFailure(errorText(err));
        if (err instanceof ApiError && err.status === 409) dayTimes.reload();
      }
      // A booking that timed out may have gone through; trying again with the same key returns it instead of holding the time twice.
      attempt.current.settle(err);
    } finally {
      setBusy(false);
    }
  };

  const footer = (
    <BookingBar
      summary={time ? slotWhen(time.startAt, time.endAt) : ''}
      total={price.total}
      onPay={book}
      payLabel={price.total ? 'Pay' : 'Book'}
      placeholder={picked.length ? 'Pick a time to book' : `Pick a ${words.service} to book`}
      loading={busy}
      disabled={!canPrice || checkingCoupon}
    />
  );

  if (!services.length) {
    return (
      <ScreenContainer title={place.name}>
        <Notice tone="warning" text={`No ${words.service} is taking bookings right now. Check back soon.`} />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer title={place.name} footer={footer}>
      <Section title={rules.maxServicesPerBooking > 1 ? `${words.Services} (up to ${rules.maxServicesPerBooking})` : words.Service} />
      <ServicePicker services={services} value={serviceIds} max={rules.maxServicesPerBooking} onChange={pickServices} />
      {picked.length > 1 ? <Text style={styles.small}>{`Done one after another, in the order you picked: ${durationText(minutes)} in all.`}</Text> : null}

      {picked.length ? (
        <>
          <Section title={words.Staff} />
          <View style={styles.picks}>
            <PickCard title="Anyone free" lines={[`We’ll book whichever ${words.staff} is free at the time you pick.`]} picked={staffId === ANYONE} onPress={() => pickStaff(ANYONE)} />
            {able.map((p) => (
              <PickCard key={p.id} title={p.name} lines={p.title ? [p.title] : []} picked={staffId === p.id} onPress={() => pickStaff(p.id)} />
            ))}
          </View>
          {!able.length ? <Notice tone="warning" text={`No one ${words.staff} does all of these. Book them one at a time.`} /> : null}

          <Section title="Day" />
          <View style={styles.bleed}>
            <DateStrip value={day} onChange={pickDay} count={Math.min(rules.bookAheadDays, 30) + 1} closedWeekdays={closedWeekdays(place.hours)} />
          </View>

          <Section title="Time" />
          {!today && !dayTimes.error ? (
            <View style={styles.skeletons}>
              {[0, 1].map((i) => (
                <Skeleton key={i} height={48} radius={12} />
              ))}
            </View>
          ) : dayTimes.error && !today ? (
            <ErrorBanner message={errorText(dayTimes.error)} onRetry={dayTimes.reload} />
          ) : (
            <>
              <TimeGrid times={times} value={time?.startAt ?? null} onChange={setStartAt} emptyText={noTimesText(today, words)} />
              {times.length ? <Legend items={LEGEND} /> : null}
            </>
          )}
        </>
      ) : null}

      {module === 'clinic' && picked.length ? (
        <>
          <Section title="Who it’s for" />
          <PatientForm value={patient} onChange={setPatient} errors={shown ? patientErrs : {}} myName={myName} />
        </>
      ) : null}

      {canPrice ? (
        <>
          {module === 'salon' ? (
            <InputField label="Note for the salon (optional)" value={note} onChangeText={setNote} multiline maxLength={NOTE_MAX} showCount placeholder="Hair length, allergies, anything to know" />
          ) : null}
          <Section title="Pay" />
          <CheckoutCoupons
            offers={offersNow?.offers ?? null}
            applied={coupon.applied}
            discount={coupon.discount}
            problem={couponProblem}
            onApply={applyCode}
            onRemove={() => setCode(null)}
            owner={words.Place}
          />
          <Card>
            <PriceLine label={picked.length === 1 ? picked[0]!.name : `${picked.length} ${words.services}`} amount={price.items} />
            {price.discount && coupon.applied ? <PriceLine label={`Coupon ${coupon.applied.code}`} amount={price.discount} minus /> : null}
            {price.fee ? <PriceLine label="Platform fee" amount={price.fee} /> : null}
            <Divider />
            <PriceLine label="Total" amount={price.total} strong />
          </Card>
          <RefundLine tiers={refundTiers(place.refunds)} what="the appointment starts" />
          <Text style={styles.small}>{place.changeRule ?? `This ${words.place} doesn’t allow time changes after booking.`}</Text>
          {price.total ? <Text style={styles.small}>{`You’ll pay on Cashfree’s secure page. The time is held for ${rules.holdMinutes} minutes while you pay.`}</Text> : null}
        </>
      ) : null}

      {failure ? <ErrorBanner message={failure} /> : null}
    </ScreenContainer>
  );
}

/** Booking at a salon or clinic: services in order, who does them, day and start time, the patient for clinics, a coupon, then Cashfree. */
export function BookPlaceScreen({ module }: { module: ApptModule }) {
  const token = useAuthToken();
  const { id, service } = useLocalSearchParams<{ id: string; service?: string }>();
  const place = useAsyncResource(() => appointmentsOf(module).get(token, id), `${module}|${id}`);
  const rules = useAsyncResource(() => appointmentsOf(module).rules(token), `${module}-rules`);

  return place.data && rules.data ? (
    <Booking module={module} place={place.data} rules={rules.data} firstService={service} />
  ) : (
    <ScreenContainer title="Book an appointment">
      <AsyncBoundary
        loading={place.loading || rules.loading}
        error={place.error ?? rules.error}
        hasData={false}
        onRetry={() => {
          place.reload();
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
  bleed: { marginHorizontal: -Spacing.three },
  picks: { gap: Spacing.two },
  small: { ...Typography.caption, color: Brand.textMuted },
  skeletons: { gap: Spacing.two },
});
