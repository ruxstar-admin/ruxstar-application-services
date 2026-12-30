import { useCallback, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { BookingBar, DateStrip, RefundLine } from '@/components/booking';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { Skeleton } from '@/components/ui/Skeleton';
import { TextLink } from '@/components/ui/TextLink';
import { Stepper } from '@/components/ui/Stepper';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { Card, Divider, Notice, PickCard, PriceLine, Section } from '@/features/coaching/components/Parts';
import { CheckoutCoupons } from '@/features/coupons/components/CheckoutCoupons';
import { couponState } from '@/features/coupons/lib/coupons';
import { errorText } from '@/features/events/lib/messages';
import { money } from '@/features/vendor/lib/pod';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { IdempotentAttempt } from '@/lib/api-client';
import { ApiError } from '@/lib/api-error';
import { istDayKey } from '@/lib/booking/days';
import { Feedback } from '@/lib/haptics';
import { KycService } from '@/services/kyc-service';
import { StaysService } from '@/services/stays-service';
import type { KycCaseStatus } from '@/types/kyc';
import type { PropertyDetail, StayOffers, StayUnit, StaysRules } from '@/types/stays';
import { BedDots } from '../components/BedDots';
import { OwnerDues } from '../components/OwnerDues';
import { staysReturn } from '../lib/checkout';
import { askOf, canTakeWhole, clampUnits, freeBeds, goneText, MAX_PICKED_BEDS, maxUnits, pricedChoice, stayPickOf, stayPrice, toggleBed, toggleRoom, unitsOf, type PricedChoice, type RoomChoice } from '../lib/reserve';
import { dayShort, perText, plural, pricesText, roomText } from '../lib/stays';

const lineOf = (p: PricedChoice) => roomText({ name: p.room.name, kind: p.room.kind, whole: p.whole, beds: p.beds });

const UNIT_LABEL: Record<StayUnit, string> = { month: 'By the month', night: 'By the night' };

/** Reserving needs approved base KYC; this says what's left and sends them to verify, then checks again on the way back. */
function KycGate({ status, onVerify }: { status: KycCaseStatus; onVerify: () => void }) {
  const text =
    status === 'submitted'
      ? 'Your ID check is with Ruxstar. You can reserve as soon as it’s approved; it usually takes a few minutes.'
      : status === 'locked'
        ? 'Your ID check is locked after too many tries. Contact Ruxstar support to reopen it.'
        : status === 'rejected'
          ? 'Your ID check needs another look. Fix it, then come back to reserve.'
          : 'PG and hostel owners need tenants with a verified ID. Verify once with Aadhaar, PAN and a selfie, then come back here.';
  return (
    <Card>
      <Text style={styles.strong}>Verify your ID to reserve</Text>
      <Text style={styles.small}>{text}</Text>
      {status === 'submitted' || status === 'locked' ? null : <PrimaryButton label={status === 'rejected' ? 'Fix my ID check' : 'Verify my ID'} onPress={onVerify} />}
    </Card>
  );
}

function Reserve({ property, rules, firstRoom }: { property: PropertyDetail; rules: StaysRules; firstRoom?: string }) {
  const router = useRouter();
  const token = useAuthToken();
  const rooms = property.rooms.filter((r) => r.status === 'live');
  const [roomId, setRoomId] = useState(() => (rooms.some((r) => r.id === firstRoom) ? firstRoom! : (rooms[0]?.id ?? '')));
  const [wantUnit, setWantUnit] = useState<StayUnit>('month');
  const [wantUnits, setWantUnits] = useState(1);
  const [day, setDay] = useState(() => istDayKey(Date.now()));
  // Opened from a private room's own button, that room is what they want.
  const [choices, setChoices] = useState<RoomChoice[]>(() => {
    const only = rooms.find((r) => r.id === firstRoom) ?? (rooms.length === 1 ? rooms[0] : undefined);
    return only?.kind === 'private' ? [{ roomId: only.id, bedIds: [], whole: true }] : [];
  });
  const [code, setCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const attempt = useRef(new IdempotentAttempt());

  const kyc = useAsyncResource(() => KycService.getOverview(token), 'kyc');
  const reloadKyc = kyc.reload;
  useRefetchOnFocus(useCallback(() => reloadKyc(), [reloadKyc]));
  const kycStatus = kyc.data?.base.status;
  const verified = kycStatus === 'approved';

  const room = rooms.find((r) => r.id === roomId);
  const units = room ? unitsOf(room.prices) : [];
  const unit = units.includes(wantUnit) ? wantUnit : (units[0] ?? 'month');
  const n = clampUnits(wantUnits, unit, rules);
  const most = maxUnits(unit, rules);

  const stayKey = `${day}|${unit}|${n}`;
  const avail = useAsyncResource(() => StaysService.availability(token, property.id, stayPickOf(day, unit, n)).then((data) => ({ key: stayKey, data })), stayKey);
  const fresh = avail.data?.key === stayKey ? avail.data.data : undefined;
  const roomAvail = fresh?.rooms.find((r) => r.id === roomId);
  const privateRoom = room?.kind === 'private';
  const here = choices.find((c) => c.roomId === roomId);
  const checked = fresh ? choices.map((choice) => ({ choice, got: pricedChoice(choice, fresh.rooms) })) : [];
  const picks = checked.flatMap(({ got }) => (got ? [got] : []));
  const gone = fresh ? checked.filter(({ got }) => !got).map(({ choice }) => goneText(choice, fresh.rooms)) : [];
  const bedCount = picks.reduce((sum, p) => sum + p.beds.length, 0);
  const tooMany = bedCount > MAX_PICKED_BEDS;
  const items = picks.reduce((sum, p) => sum + p.items, 0);

  const canPrice = !!room && picks.length > 0 && !gone.length && !tooMany && !!fresh?.reservable;
  const pick = { ...stayPickOf(day, unit, n), rooms: picks.map(askOf) };
  const offersKey = canPrice ? `${JSON.stringify(pick)}|${code ?? ''}` : 'none';
  const offers = useAsyncResource<{ key: string; result: StayOffers | null }>(
    () =>
      canPrice
        ? StaysService.offers(token, property.id, { ...pick, ...(code ? { code } : {}) }).then((result) => ({ key: offersKey, result }))
        : Promise.resolve({ key: offersKey, result: null }),
    offersKey,
  );
  const offersNow = offers.data?.key === offersKey ? offers.data.result : undefined;
  const coupon = couponState(offersNow, code, 'Property');
  const checkingCoupon = !!code && canPrice && offers.data?.key !== offersKey && !offers.error;
  const couponProblem = coupon.problem ?? (code && offers.error && offers.data?.key !== offersKey ? errorText(offers.error) : null);
  const price = stayPrice(items, property.platformFee, coupon.discount);

  const reset = () => setFailure(null);
  const choose = (next: RoomChoice[]) => {
    setChoices(next);
    setFailure(null);
  };
  const applyCode = (next: string) => (next === code ? offers.reload() : setCode(next));
  const verify = () => router.push('/(customer)/settings/verification');

  const place = async () => {
    if (!canPrice) return;
    setBusy(true);
    setFailure(null);
    const body = { ...pick, ...(coupon.applied ? { coupon: coupon.applied.code } : {}), returnTo: staysReturn() };
    try {
      const { reservation, checkoutUrl } = await StaysService.reserve(token, property.id, body, { idempotencyKey: attempt.current.keyFor([property.id, body]) });
      attempt.current.settle();
      Feedback.success();
      router.replace({ pathname: '/(customer)/stays/order/[id]', params: { id: reservation.id, ...(checkoutUrl ? { pay: '1' } : { fresh: '1' }) } });
    } catch (err) {
      Feedback.error();
      if (err instanceof ApiError && err.code === 'COUPON_INVALID') {
        setCode(null);
        setFailure(`${err.message} We took the coupon off, so the total is ${money(stayPrice(items, property.platformFee).total)} now.`);
      } else if (err instanceof ApiError && err.code === 'KYC_REQUIRED') {
        kyc.reload();
        setFailure('Verify your ID first, then reserve.');
      } else {
        setFailure(errorText(err));
        if (err instanceof ApiError && err.status === 409) avail.reload();
      }
      // A reservation that timed out may have gone through; trying again with the same key returns it instead of holding the bed twice.
      attempt.current.settle(err);
    } finally {
      setBusy(false);
    }
  };

  if (!room) {
    return (
      <ScreenContainer title={property.name}>
        <Notice tone="warning" text="No room is taking reservations right now. Check back soon." />
      </ScreenContainer>
    );
  }

  const what = picks.length > 1 ? `${plural(picks.length, 'room')}, ${plural(bedCount, 'bed')}` : picks[0] ? lineOf(picks[0]) : '';
  const summary = canPrice ? `${what} · ${dayShort(day)} · ${plural(n, unit)}` : '';
  const footer = (
    <BookingBar
      summary={summary}
      total={price.total}
      onPay={place}
      payLabel={price.total ? 'Pay' : 'Reserve'}
      placeholder="Pick beds or rooms"
      loading={busy}
      disabled={!verified || !canPrice || checkingCoupon}
    />
  );
  const free = roomAvail ? freeBeds(roomAvail) : [];

  return (
    <ScreenContainer title={property.name} footer={footer}>
      {kycStatus && !verified ? <KycGate status={kycStatus} onVerify={verify} /> : null}
      {kyc.error && !kyc.data ? <ErrorBanner message="Could not check your ID verification." onRetry={kyc.reload} /> : null}

      {rooms.length > 1 ? (
        <>
          <Section title="Room" />
          <Text style={styles.small}>Booking for more people? Pick beds in as many rooms as you need and pay once.</Text>
          <View style={styles.bleed}>
            <ChoiceChips
              options={rooms.map((r) => ({ key: r.id, label: choices.some((c) => c.roomId === r.id) ? `${r.name} ✓` : r.name }))}
              value={roomId}
              onChange={(next) => {
                setRoomId(next);
                reset();
              }}
            />
          </View>
        </>
      ) : null}
      <Text style={styles.small}>{`${room.name} · ${pricesText(room.prices)} ${perText(room.kind)}`}</Text>

      {units.length > 1 ? (
        <>
          <Section title="Stay" />
          <View style={styles.bleed}>
            <ChoiceChips
              options={units.map((u) => ({ key: u, label: UNIT_LABEL[u] }))}
              value={unit}
              onChange={(u) => {
                setWantUnit(u);
                setWantUnits(1);
                reset();
              }}
            />
          </View>
        </>
      ) : null}

      <Section title="Move-in day" />
      <View style={styles.bleed}>
        <DateStrip
          value={day}
          onChange={(d) => {
            setDay(d);
            reset();
          }}
          count={rules.bookAheadDays + 1}
        />
      </View>

      {unit === 'night' ? (
        <View style={styles.units}>
          <View style={styles.flex}>
            <Text style={styles.strong}>Nights</Text>
            <Text style={styles.small}>{`Check out ${dayShort(fresh?.until ?? day)}${most > 1 ? ` · up to ${plural(most, 'night')}` : ''}`}</Text>
          </View>
          <Stepper
            label="Nights"
            value={n}
            min={1}
            max={most}
            onChange={(v) => {
              setWantUnits(v);
              reset();
            }}
          />
        </View>
      ) : most > 1 ? (
        <View style={styles.units}>
          <View style={styles.flex}>
            <Text style={styles.strong}>Months to pay now</Text>
            <Text style={styles.small}>The bed stays yours after them until you give notice.</Text>
          </View>
          <Stepper
            label="Months"
            value={n}
            min={1}
            max={most}
            onChange={(v) => {
              setWantUnits(v);
              reset();
            }}
          />
        </View>
      ) : (
        <Text style={styles.small}>You pay the first month now to reserve. Later months are paid to the owner, and the bed stays yours until you give notice.</Text>
      )}

      <Section title={privateRoom ? 'Room' : 'Bed'} />
      {!fresh && !avail.error ? (
        <Skeleton height={64} radius={12} />
      ) : avail.error && !fresh ? (
        <ErrorBanner message={errorText(avail.error)} onRetry={avail.reload} />
      ) : fresh && !fresh.reservable ? (
        <Notice tone="warning" text={`This move-in day can’t be reserved. Pick a day within the next ${plural(rules.bookAheadDays, 'day')}.`} />
      ) : roomAvail ? (
        privateRoom ? (
          <PickCard
            title={room.name}
            lines={[roomAvail.roomTotal !== null ? `Free from ${dayShort(day)}` : 'Taken for these dates. Try another day or room.']}
            right={roomAvail.roomTotal !== null ? money(roomAvail.roomTotal) : undefined}
            picked={!!here}
            disabled={roomAvail.roomTotal === null}
            onPress={() => choose(toggleRoom(choices, room.id))}
          />
        ) : (
          <>
            <BedDots beds={roomAvail.beds} picked={here && !here.whole ? here.bedIds : undefined} onPick={(bedId) => choose(toggleBed(choices, room.id, bedId))} />
            <Text style={styles.small}>{free.length ? `${plural(free.length, 'bed')} free from ${dayShort(day)}. Tap the ones you need.` : 'Every bed is taken for these dates. Try another day or room.'}</Text>
            {canTakeWhole(room) ? (
              <PickCard
                title="The whole room"
                lines={[`All ${room.beds} beds, just for you`]}
                right={roomAvail.roomTotal !== null ? money(roomAvail.roomTotal) : undefined}
                picked={!!here?.whole}
                disabled={roomAvail.roomTotal === null}
                note={roomAvail.roomTotal === null ? 'Some beds are taken for these dates.' : null}
                onPress={() => choose(toggleRoom(choices, room.id))}
              />
            ) : null}
          </>
        )
      ) : null}

      {gone.length ? (
        <>
          <Notice tone="warning" text={`${gone.join(', ')} ${gone.length === 1 ? 'isn’t' : 'aren’t'} free for these dates. Pick another bed, room or date.`} />
          <TextLink label="Take out what isn’t free" onPress={() => choose(checked.filter((c) => c.got).map((c) => c.choice))} />
        </>
      ) : null}
      {tooMany ? <Notice tone="warning" text={`Reserve up to ${MAX_PICKED_BEDS} beds at a time.`} /> : null}

      {canPrice ? (
        <>
          <Section title="Pay" />
          <CheckoutCoupons
            offers={offersNow?.offers ?? null}
            applied={coupon.applied}
            discount={coupon.discount}
            problem={couponProblem}
            onApply={applyCode}
            onRemove={() => setCode(null)}
            owner="Property"
          />
          <Card>
            {picks.length === 1 && bedCount === 1 ? (
              <PriceLine label={`Rent, ${plural(n, unit)}`} amount={price.items} />
            ) : (
              picks.map((p) => (
                <PriceLine
                  key={p.room.id}
                  label={p.room.kind === 'shared' && p.beds.length > 1 ? `${lineOf(p)} · ${p.beds.length} × ${money(p.items / p.beds.length)}` : lineOf(p)}
                  amount={p.items}
                />
              ))
            )}
            {price.discount && coupon.applied ? <PriceLine label={`Coupon ${coupon.applied.code}`} amount={price.discount} minus /> : null}
            {price.fee ? <PriceLine label="Platform fee" amount={price.fee} /> : null}
            <Divider />
            <PriceLine label="Total due today" amount={price.total} strong />
            <OwnerDues deposit={property.depositDetail} extras={property.extras} />
          </Card>
          <RefundLine text={property.refundRule} refundable />
          {price.total ? <Text style={styles.small}>{`You’ll pay on Cashfree’s secure page. ${bedCount > 1 ? 'Everything you picked is' : 'It is'} held for ${rules.holdMinutes} minutes while you pay.`}</Text> : null}
        </>
      ) : null}

      {failure ? <ErrorBanner message={failure} /> : null}
    </ScreenContainer>
  );
}

/** Reserving a bed or room: room, month or night, move-in day, the bed, an ID check, a coupon, then Cashfree. */
export function ReserveScreen() {
  const token = useAuthToken();
  const { id, room } = useLocalSearchParams<{ id: string; room?: string }>();
  const property = useAsyncResource(() => StaysService.get(token, id), id);
  const rules = useAsyncResource(() => StaysService.rules(token), 'stays-rules');

  return property.data && rules.data ? (
    <Reserve property={property.data} rules={rules.data} firstRoom={room} />
  ) : (
    <ScreenContainer title="Reserve">
      <AsyncBoundary
        loading={property.loading || rules.loading}
        error={property.error ?? rules.error}
        hasData={false}
        onRetry={() => {
          property.reload();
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
  flex: { flex: 1, gap: 2 },
  units: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  strong: { ...Typography.bodyStrong, fontSize: 15, color: Brand.text },
  small: { ...Typography.caption, color: Brand.textMuted },
});
