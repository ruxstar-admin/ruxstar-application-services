import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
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
import { usePaginated } from '@/hooks/use-paginated';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { withActionKey } from '@/lib/api-client';
import { istDayKey } from '@/lib/booking/days';
import { Feedback } from '@/lib/haptics';
import { GymService } from '@/services/gym-service';
import { reviewsOf } from '@/services/review-service';
import type { Membership } from '@/types/gym';
import { MemberTrainerSection } from '../components/TrainerPicker';
import { FreezeSheet } from '../components/FreezeSheet';
import { gymReturn, openGymCheckout } from '../lib/checkout';
import {
  MEMBERSHIP_STATE,
  canRenew,
  cancelRefundText,
  cancelledText,
  dateText,
  dayRangeText,
  daysLeftText,
  freezeWindow,
  offlineText,
  openFreeze,
  progressOf,
  renewFrom,
} from '../lib/gym';
import { PendingPayment, useWhilePending } from '@/components/ui/PendingPayment';

const CHECKINS_SHOWN = 5;

/** The days the member checked in, newest first: a few, then the rest on asking. */
function Checkins({ membershipId, visits }: { membershipId: string; visits: number }) {
  const token = useAuthToken();
  const list = usePaginated((cursor) => GymService.checkins(token, membershipId, cursor));
  const [all, setAll] = useState(false);
  if (!visits) return <Text style={styles.muted}>No check-ins yet. Show your pass at the desk when you go.</Text>;
  if (list.loading) return <ActivityIndicator color={Brand.primarySoft} />;
  if (list.error && !list.items.length) return <ErrorBanner message={errorText(list.error)} onRetry={list.retry} />;
  const shown = all ? list.items : list.items.slice(0, CHECKINS_SHOWN);
  const more = !all ? list.items.length > CHECKINS_SHOWN : list.items.length < visits;
  return (
    <>
      <Facts>
        {shown.map((c) => (
          <Fact key={c.id} icon={c.method === 'pass' ? 'qr-code-outline' : 'person-outline'} title={dayText(c.at)} detail={`${timeText(c.at)} · ${c.method === 'pass' ? 'Pass scanned' : 'At the desk'}`} />
        ))}
      </Facts>
      {list.loadingMore ? <ActivityIndicator color={Brand.primarySoft} /> : null}
      {more ? (
        <TextLink
          muted
          label="Show more"
          onPress={() => {
            if (all) list.loadMore();
            else setAll(true);
          }}
        />
      ) : null}
    </>
  );
}

function MembershipView({ m, reload, openPay, fresh, freezeLeadDays }: { m: Membership; reload: () => void; openPay: boolean; fresh: boolean; freezeLeadDays: number | null }) {
  const router = useRouter();
  const token = useAuthToken();
  const [today] = useState(() => istDayKey(Date.now()));
  const [paying, setPaying] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [freezing, setFreezing] = useState(false);
  const [unfreezing, setUnfreezing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [sheetFailure, setSheetFailure] = useState<string | null>(null);
  const opened = useRef(false);
  const state = MEMBERSHIP_STATE[m.state];
  const unpaid = m.status === 'awaiting_payment';
  const pending = unpaid && !!m.paymentPending;
  useWhilePending(pending, reload);
  const confirmed = m.status === 'confirmed';
  const running = m.state === 'active' || m.state === 'frozen';
  const freeze = confirmed ? openFreeze(m.freezes, today) : null;
  const span = freezeLeadDays === null ? null : freezeWindow(m, today, freezeLeadDays);
  const pastFreezes = m.freezes.filter((f) => f !== freeze && f.days > 0);
  const who = cancelledText(m, 'customer');

  const pay = useCallback(async () => {
    setPaying(true);
    setFailure(null);
    try {
      const { checkoutUrl } = await GymService.pay(token, m.id, gymReturn());
      await openGymCheckout(checkoutUrl);
    } catch (err) {
      setFailure(errorText(err));
    } finally {
      setPaying(false);
      reload();
    }
  }, [token, m.id, reload]);

  useEffect(() => {
    if (openPay && unpaid && !pending && !opened.current) {
      opened.current = true;
      void pay();
    }
  }, [openPay, unpaid, pending, pay]);

  const act = async (run: () => Promise<unknown>, done: () => void, onFail: (text: string) => void = setFailure) => {
    setBusy(true);
    setFailure(null);
    setSheetFailure(null);
    try {
      await run();
      Feedback.success();
      done();
      reload();
    } catch (err) {
      Feedback.error();
      onFail(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const cancel = () =>
    act(
      () => withActionKey('gym-cancel', { id: m.id }, (idempotencyKey) => GymService.cancel(token, m.id, { idempotencyKey })),
      () => setCancelling(false),
    ).finally(() => setCancelling(false));
  const doFreeze = (from: string, days: number) =>
    act(
      () => withActionKey('gym-freeze', { id: m.id, from, days }, (idempotencyKey) => GymService.freeze(token, m.id, { from, days }, { idempotencyKey })),
      () => setFreezing(false),
      setSheetFailure,
    );
  const unfreeze = () =>
    act(
      () => withActionKey('gym-unfreeze', { id: m.id, from: freeze?.from }, (idempotencyKey) => GymService.unfreeze(token, m.id, { idempotencyKey })),
      () => setUnfreezing(false),
    ).finally(() => setUnfreezing(false));
  const renew = () =>
    router.push({
      pathname: '/(customer)/gym/join/[id]',
      params: { id: m.gym.id, ...(m.plan.kind !== 'trial' ? { plan: m.plan.kind } : {}), ...(m.endDate >= today ? { renew: renewFrom(m, today) } : {}) },
    });

  const footer = pending ? null : unpaid ? (
    <PrimaryButton label={`Pay ${money(m.price.total)}`} loading={paying} onPress={pay} />
  ) : m.state === 'active' ? (
    <PrimaryButton label="Show my pass" onPress={() => router.push({ pathname: '/(customer)/gym/pass/[id]', params: { id: m.id } })} />
  ) : m.state === 'expired' && canRenew(m) ? (
    <PrimaryButton label="Renew" onPress={renew} />
  ) : null;

  return (
    <ScreenContainer title="Membership" footer={footer}>
      {fresh && confirmed ? (
        <View style={styles.yay}>
          <Ionicons name="checkmark-circle" size={22} color={Brand.success} />
          <Text style={styles.yayText}>{m.price.total === 0 ? 'Your trial is booked. Show your pass at the desk.' : 'You’re a member. See you at the gym!'}</Text>
        </View>
      ) : null}

      <View style={styles.head}>
        <View style={styles.headText}>
          <Text style={styles.title} accessibilityRole="link" onPress={() => router.push({ pathname: '/(customer)/gym/[id]', params: { id: m.gym.id } })}>
            {m.gym.name}
          </Text>
          <Text style={styles.muted}>{m.plan.kind === 'trial' ? `${m.plan.days}-day trial` : m.plan.label}</Text>
          {who ? <Text style={styles.muted}>{who}</Text> : null}
        </View>
        <Badge label={state.label} tone={state.tone} />
      </View>

      {confirmed ? (
        <View style={styles.days} accessible accessibilityLabel={`${daysLeftText(m, today)}. ${dayRangeText(m.startDate, m.endDate)}`}>
          <Text style={styles.big}>{daysLeftText(m, today)}</Text>
          {running ? (
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${Math.round(progressOf(m, today) * 100)}%` }]} />
            </View>
          ) : null}
          <Text style={styles.muted}>{dayRangeText(m.startDate, m.endDate)}</Text>
        </View>
      ) : null}

      {pending ? <PendingPayment /> : null}
      {unpaid && !pending && m.payBy ? <Notice tone="warning" text={`Pay by ${timeText(m.payBy)} or this membership is dropped.`} /> : null}
      {m.gym.suspended ? <Notice tone="error" text="Ruxstar suspended this gym. Memberships not started yet are cancelled and refunded in full." /> : null}
      {m.status === 'cancelled' && m.reason ? <Notice text={m.reason} /> : null}
      {m.refunds.map((r) => (
        <Notice
          key={`${r.at}|${r.amount}`}
          tone="success"
          text={r.status === 'done' ? `${money(r.amount)} refunded to how you paid. Banks take up to 7 days to show it.` : `Refunding ${money(r.amount)}…`}
        />
      ))}
      {m.state === 'upcoming' ? <Notice text={`Your pass works from ${dateText(m.startDate)}.`} /> : null}

      {freeze ? (
        <>
          <Notice text={freeze.from <= today ? `Frozen until ${dateText(freeze.to)}. Come back early to use the days left later.` : `Freeze planned: ${dayRangeText(freeze.from, freeze.to)}.`} />
          <PrimaryButton label={freeze.from <= today ? 'Unfreeze from today' : 'Call off this freeze'} variant="outline" onPress={() => setUnfreezing(true)} />
        </>
      ) : null}
      {span ? <PrimaryButton label="Freeze" variant="outline" onPress={() => setFreezing(true)} /> : null}

      <Section title="Details" />
      <Facts>
        <Fact icon="calendar-outline" title={dayRangeText(m.startDate, m.endDate)} detail={m.plan.kind === 'day_pass' ? 'One day' : null} />
        <Fact
          icon="walk-outline"
          title={`${m.visits} visit${m.visits === 1 ? '' : 's'}`}
          detail={m.lastVisitAt ? `Last on ${dayText(m.lastVisitAt)}` : null}
        />
        {m.plan.freezeDays ? (
          <Fact icon="snow-outline" title={`${m.freezeDaysLeft} of ${m.plan.freezeDays} freeze days left`} detail={pastFreezes.length ? pastFreezes.map((f) => dayRangeText(f.from, f.to)).join(', ') : null} />
        ) : null}
      </Facts>
      <TextLink label="Get directions" onPress={() => Linking.openURL(mapsUrl(m.gym))} />
      {m.gym.address ? <Text style={styles.muted}>{`${m.gym.address}, ${m.gym.city}`}</Text> : null}

      {confirmed ? (
        <MemberTrainerSection
          membershipId={m.id}
          gymId={m.gym.id}
          trainer={m.trainer ?? null}
          canSet={!!m.canSetTrainer}
          save={(pick, idempotencyKey) => GymService.setTrainer(token, m.id, pick, { idempotencyKey })}
          onSaved={reload}
        />
      ) : null}

      {confirmed ? (
        <>
          <Section title="Check-ins" />
          <Checkins membershipId={m.id} visits={m.visits} />
        </>
      ) : null}

      <Section title={`Membership #${m.orderNo}`} />
      {m.offline ? <Text style={styles.muted}>{offlineText(m.offline)}</Text> : <Card>
        <PriceLine label={m.plan.label} amount={m.price.items} />
        {m.price.discount ? <PriceLine label={m.coupon ? `Coupon ${m.coupon.code}` : 'Discount'} amount={m.price.discount} minus /> : null}
        {m.price.platformFee ? <PriceLine label="Platform fee" amount={m.price.platformFee} /> : null}
        <Divider />
        <PriceLine label="Total" amount={m.price.total} strong />
      </Card>}
      <Text style={styles.muted}>{`By ${m.business.name}`}</Text>
      <OrderInvoices refs={m.invoices} paymentOf={m.id} />

      {canRenew(m) && m.state !== 'expired' ? <TextLink label="Renew this membership" onPress={renew} /> : null}
      {m.canCancel ? (
        <TextLink muted label={unpaid || !m.refundIfCancelled ? 'Cancel' : `Cancel and get ${money(m.refundIfCancelled)} back`} onPress={() => setCancelling(true)} />
      ) : null}
      {m.canReview ? (
        <RateOrderCard
          order={{
            id: m.id,
            name: m.gym.name,
            reviewUntil: m.reviewUntil ?? null,
            api: reviewsOf('gym'),
            noun: 'membership',
            ask: 'Rate this gym',
            placeholder: 'The equipment, the trainers, how clean and crowded it is',
          }}
        />
      ) : null}
      {failure ? <ErrorBanner message={failure} onRetry={reload} /> : null}

      <ConfirmSheet
        visible={cancelling}
        title="Cancel this membership?"
        message={cancelRefundText(m)}
        confirmLabel="Cancel membership"
        loading={busy}
        onConfirm={() => void cancel()}
        onCancel={() => setCancelling(false)}
      />
      <ConfirmSheet
        visible={unfreezing}
        title={freeze && freeze.from <= today ? 'Unfreeze from today?' : 'Call off this freeze?'}
        message="You can check in again from today. The days you don’t use go back to your plan, and your end date moves up."
        confirmLabel="Unfreeze"
        loading={busy}
        onConfirm={() => void unfreeze()}
        onCancel={() => setUnfreezing(false)}
      />
      {span ? (
        <FreezeSheet
          key={`${span.first}|${span.maxDays}`}
          visible={freezing}
          span={span}
          endDate={m.endDate}
          loading={busy}
          failure={sheetFailure}
          onConfirm={(from, days) => void doFreeze(from, days)}
          onClose={() => setFreezing(false)}
        />
      ) : null}
    </ScreenContainer>
  );
}

/** One membership: days left, the pass, freezing, check-ins, paying, cancelling before it starts, invoices, a review and renewing. */
export function MembershipScreen() {
  const token = useAuthToken();
  const { id, pay, fresh } = useLocalSearchParams<{ id: string; pay?: string; fresh?: string }>();
  const { data, loading, error, reload } = useAsyncResource(() => GymService.membership(token, id), id);
  const rules = useAsyncResource(() => GymService.rules(token), 'gym-rules');
  useRefetchOnFocus(useCallback(() => reload(), [reload]));
  return data ? (
    <MembershipView m={data} reload={reload} openPay={pay === '1'} fresh={fresh === '1' || pay === '1'} freezeLeadDays={rules.data?.freezeLeadDays ?? null} />
  ) : (
    <ScreenContainer title="Membership">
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
  days: { gap: Spacing.one, padding: Spacing.three, borderRadius: Radius.lg, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border },
  big: { ...Typography.title, color: Brand.text },
  track: { height: 6, borderRadius: Radius.pill, backgroundColor: Brand.surfaceAlt, overflow: 'hidden' },
  fill: { height: 6, borderRadius: Radius.pill, backgroundColor: Brand.primary },
});
