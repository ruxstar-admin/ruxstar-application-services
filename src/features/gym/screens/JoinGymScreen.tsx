import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { BookingBar } from '@/components/booking';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { Card, Divider, Notice, PickCard, PriceLine, Section } from '@/features/coaching/components/Parts';
import { CheckoutCoupons } from '@/features/coupons/components/CheckoutCoupons';
import { couponState } from '@/features/coupons/lib/coupons';
import { errorText } from '@/features/events/lib/messages';
import { money } from '@/features/vendor/lib/pod';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { IdempotentAttempt } from '@/lib/api-client';
import { ApiError } from '@/lib/api-error';
import { istDayKey } from '@/lib/booking/days';
import { Feedback } from '@/lib/haptics';
import { GymService } from '@/services/gym-service';
import type { GymDetail, GymOffers, GymRules, JoinBody, PlanKind } from '@/types/gym';
import { TrainerFields } from '../components/TrainerPicker';
import { pickOf, trainerDraftFor } from '../lib/trainer';
import { DayPicker } from '../components/DayPicker';
import { gymReturn } from '../lib/checkout';
import { canStartOn, dateText, dayRangeText, endDateOf, gymQuote, planName, planPriceText, startWindow } from '../lib/gym';

function Join({ gym, rules, firstPlan, renewFrom }: { gym: GymDetail; rules: GymRules; firstPlan?: string; renewFrom?: string }) {
  const router = useRouter();
  const token = useAuthToken();
  const [today] = useState(() => istDayKey(Date.now()));
  const span = startWindow(today, gym.startAheadDays, renewFrom);
  const [kind, setKind] = useState<PlanKind | null>(() => gym.plans.find((p) => p.kind === firstPlan)?.kind ?? (gym.plans.length === 1 ? gym.plans[0]!.kind : null));
  const [start, setStart] = useState<string | null>(() => (renewFrom && canStartOn(renewFrom, span) ? renewFrom : today));
  const [training, setTraining] = useState(() => trainerDraftFor(null));
  const [code, setCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const attempt = useRef(new IdempotentAttempt());

  const plan = gym.plans.find((p) => p.kind === kind) ?? null;
  const free = plan?.price === 0;
  const offersKey = plan && !free ? `${plan.kind}|${code ?? ''}` : 'none';
  const offers = useAsyncResource<{ key: string; result: GymOffers | null }>(
    () =>
      plan && !free
        ? GymService.offers(token, gym.id, { plan: plan.kind, ...(code ? { code } : {}) }).then((result) => ({ key: offersKey, result }))
        : Promise.resolve({ key: offersKey, result: null }),
    offersKey,
  );
  const offersNow = offers.data?.key === offersKey ? offers.data.result : undefined;
  const coupon = couponState(offersNow, code, 'Gym');
  const checkingCoupon = !!code && !!plan && offers.data?.key !== offersKey && !offers.error;
  const couponProblem = coupon.problem ?? (code && offers.error && offers.data?.key !== offersKey ? errorText(offers.error) : null);

  const quote = gymQuote(plan?.price ?? 0, gym.platformFee, coupon.discount);
  const end = plan && start ? endDateOf(plan, start) : null;
  const trainer = training.trainerId ? pickOf(training, gym.trainers, gym.hours) : null;
  const trainerOk = !training.trainerId || !!trainer;
  const ready = !!plan && !!start && canStartOn(start, span);

  const pickPlan = (next: PlanKind) => {
    setKind(next);
    setCode(null);
    setFailure(null);
  };
  const applyCode = (next: string) => (next === code ? offers.reload() : setCode(next));

  const join = async () => {
    if (!plan || !start) return;
    setBusy(true);
    setFailure(null);
    const body: JoinBody = { plan: plan.kind, startDate: start, ...(trainer ? { trainer } : {}), ...(coupon.applied && !free ? { coupon: coupon.applied.code } : {}), returnTo: gymReturn() };
    try {
      const { membership, checkoutUrl } = await GymService.join(token, gym.id, body, { idempotencyKey: attempt.current.keyFor([gym.id, body]) });
      attempt.current.settle();
      Feedback.success();
      router.replace({ pathname: '/(customer)/gym/membership/[id]', params: { id: membership.id, ...(checkoutUrl ? { pay: '1' } : { fresh: '1' }) } });
    } catch (err) {
      Feedback.error();
      if (err instanceof ApiError && err.code === 'COUPON_INVALID') {
        setCode(null);
        setFailure(`${err.message} We took the coupon off, so the total is ${money(quote.total + quote.discount)} now.`);
      } else {
        setFailure(errorText(err));
      }
      // A join that timed out may have gone through; trying again with the same key returns it instead of making a second.
      attempt.current.settle(err);
    } finally {
      setBusy(false);
    }
  };

  const footer = (
    <BookingBar
      summary={plan && start && end ? `${planName(plan)} · ${dayRangeText(start, end)}` : ''}
      total={quote.total}
      onPay={join}
      payLabel={free ? 'Start trial' : 'Pay'}
      placeholder={!plan ? 'Pick a plan' : 'Pick a start date'}
      loading={busy}
      disabled={!ready || !trainerOk || checkingCoupon}
    />
  );

  if (!gym.canJoin || !gym.plans.length) {
    return (
      <ScreenContainer title={gym.name}>
        <Notice tone="warning" text={gym.whyNot ?? 'This gym isn’t taking members right now. Check back soon.'} />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer title={gym.name} footer={footer}>
      {gym.womenOnly ? <Notice text="This gym is for women only." /> : null}
      {renewFrom ? <Notice tone="success" text={`Renewing: your new plan can start on ${dateText(renewFrom)}, the day after your current one ends.`} /> : null}

      <Section title="Plan" />
      <View style={styles.picks}>
        {gym.plans.map((p) => (
          <PickCard
            key={p.kind}
            title={planName(p)}
            lines={[
              ...(p.freezeDays ? [`Freeze up to ${p.freezeDays} day${p.freezeDays === 1 ? '' : 's'}`] : []),
              ...(p.kind === 'trial' ? ['Once per member at this gym'] : []),
            ]}
            right={planPriceText(p)}
            picked={p.kind === kind}
            onPress={() => pickPlan(p.kind)}
          />
        ))}
      </View>

      <Section title="Start date" />
      <DayPicker first={span.first} last={span.last} extra={span.extra} value={start} onChange={setStart} note="can start" />
      {plan && start && end ? (
        <Text style={styles.small}>{plan.kind === 'day_pass' ? `For ${dateText(start)} only.` : `Runs ${dayRangeText(start, end)}.`}</Text>
      ) : (
        <Text style={styles.small}>{gym.startAheadDays ? `Start today or up to ${gym.startAheadDays} days ahead.` : 'Memberships start today.'}</Text>
      )}

      {gym.trainers.length ? (
        <>
          <Section title="Trainer (optional)" />
          <TrainerFields gym={gym} draft={training} onChange={setTraining} none />
          <Text style={styles.small}>{trainerOk ? 'You or the gym can change this later.' : 'Pick your days and a time to go on.'}</Text>
        </>
      ) : null}

      {ready ? (
        <>
          <Section title="Pay" />
          {!free ? (
            <CheckoutCoupons
              offers={offersNow?.offers ?? null}
              applied={coupon.applied}
              discount={coupon.discount}
              problem={couponProblem}
              onApply={applyCode}
              onRemove={() => setCode(null)}
              owner="Gym"
            />
          ) : null}
          <Card>
            <PriceLine label={planName(plan!)} amount={quote.items} />
            {quote.discount && coupon.applied ? <PriceLine label={`Coupon ${coupon.applied.code}`} amount={quote.discount} minus /> : null}
            {quote.platformFee ? <PriceLine label="Platform fee" amount={quote.platformFee} /> : null}
            <Divider />
            <PriceLine label="Total" amount={quote.total} strong />
          </Card>
          <Text style={styles.small}>
            {free
              ? 'Your trial starts on the day you picked. Show your pass at the desk.'
              : `You’ll pay on Cashfree’s secure page. Your membership is held for ${rules.holdMinutes} minutes while you pay.`}
          </Text>
          {!free ? (
            <Text style={styles.small}>
              {quote.platformFee
                ? `Cancel before ${dateText(start!)} to get ${money(quote.total - quote.platformFee)} back; the platform fee isn’t refunded. Once it starts, it can’t be cancelled.`
                : `Cancel before ${dateText(start!)} to get it all back. Once it starts, it can’t be cancelled.`}
            </Text>
          ) : null}
        </>
      ) : null}

      {failure ? <ErrorBanner message={failure} /> : null}
    </ScreenContainer>
  );
}

/** Joining a gym: a plan, a start date, a coupon, the price, then Cashfree. A free trial starts with no payment. */
export function JoinGymScreen() {
  const token = useAuthToken();
  const { id, plan, renew } = useLocalSearchParams<{ id: string; plan?: string; renew?: string }>();
  const gym = useAsyncResource(() => GymService.get(token, id), id);
  const rules = useAsyncResource(() => GymService.rules(token), 'gym-rules');

  return gym.data && rules.data ? (
    <Join gym={gym.data} rules={rules.data} firstPlan={plan} renewFrom={renew} />
  ) : (
    <ScreenContainer title="Join a gym">
      <AsyncBoundary
        loading={gym.loading || rules.loading}
        error={gym.error ?? rules.error}
        hasData={false}
        onRetry={() => {
          gym.reload();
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
