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
import { Card, Divider, Fact, Facts, Notice, PriceLine, Section } from '@/features/coaching/components/Parts';
import { dayText, timeText } from '@/features/events/lib/events';
import { errorText } from '@/features/events/lib/messages';
import { money } from '@/features/vendor/lib/pod';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { istDayKey } from '@/lib/booking/days';
import { withActionKey } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { GymDeskService } from '@/services/gym-service';
import type { CheckinResult, DeskGym, DeskMembership } from '@/types/gym';
import { MemberTrainerSection } from '../components/TrainerPicker';
import { CHECKIN_RESULT, MEMBERSHIP_STATE, canCheckInByHand, cancelledText, dateText, dayRangeText, daysLeftText, gymCan, offlineText, openFreeze, planName } from '../lib/gym';

function MemberView({ m, gym, reload }: { m: DeskMembership; gym: DeskGym | null; reload: () => void }) {
  const token = useAuthToken();
  const [busy, setBusy] = useState<'checkin' | 'cancel' | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [result, setResult] = useState<CheckinResult | null>(null);
  const [today] = useState(() => istDayKey(Date.now()));
  const state = MEMBERSHIP_STATE[m.state];
  const cancelled = cancelledText(m, 'desk');
  const freeze = openFreeze(m.freezes, today);
  const mayCheckIn = gymCan(gym, 'gym.checkin') && canCheckInByHand(m);
  const mayCancel = gymCan(gym, 'gym.cancel') && m.canCancel;

  const checkIn = async () => {
    setBusy('checkin');
    setFailure(null);
    try {
      const res = await withActionKey('gym-desk-checkin', { id: m.id, today }, (idempotencyKey) => GymDeskService.checkIn(token, m.id, { idempotencyKey }));
      const tone = CHECKIN_RESULT[res.result].tone;
      if (tone === 'success') Feedback.success();
      else Feedback.warning();
      setResult(res);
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
      await withActionKey('gym-desk-cancel', { id: m.id, reason }, (idempotencyKey) => GymDeskService.cancel(token, m.id, reason, { idempotencyKey }));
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

  const footer = mayCheckIn ? <PrimaryButton label="Check in by hand" loading={busy === 'checkin'} onPress={() => void checkIn()} /> : undefined;

  return (
    <ScreenContainer title={`Membership #${m.orderNo}`} footer={footer}>
      <View style={styles.head}>
        <View style={styles.headText}>
          <Text style={styles.title}>{m.customer.name}</Text>
          <Text style={styles.muted}>{planName(m.plan)}</Text>
          <Text style={styles.muted}>{daysLeftText(m, today)}</Text>
        </View>
        <Badge label={state.label} tone={state.tone} />
      </View>
      {m.customer.phone ? <TextLink label={`Call ${m.customer.phone}`} onPress={() => Linking.openURL(`tel:${m.customer.phone}`)} /> : null}

      {result ? (
        <Notice
          tone={CHECKIN_RESULT[result.result].tone}
          text={`${CHECKIN_RESULT[result.result].title}${result.checkedInAt ? ` at ${timeText(result.checkedInAt)}` : ''}. ${result.message}`}
        />
      ) : m.checkedInToday ? (
        <Notice tone="success" text="Checked in today." />
      ) : null}
      {m.status === 'awaiting_payment' ? <Notice tone="warning" text="The member is paying. It’s dropped if they don’t pay in time." /> : null}
      {cancelled ? <Notice tone="error" text={m.reason ? `${cancelled}: ${m.reason}` : cancelled} /> : null}
      {freeze ? <Notice text={freeze.from <= today ? `Frozen until ${dateText(freeze.to)}.` : `Freeze planned: ${dayRangeText(freeze.from, freeze.to)}.`} /> : null}
      {m.refunds.map((r) => (
        <Notice key={`${r.at}|${r.amount}`} tone="success" text={`${money(r.amount)} ${r.status === 'done' ? 'refunded' : 'being refunded'}: ${r.reason}`} />
      ))}

      <Section title="Membership" />
      <Facts>
        <Fact icon="calendar-outline" title={dayRangeText(m.startDate, m.endDate)} detail={m.plan.kind === 'day_pass' ? 'One day' : null} />
        <Fact icon="walk-outline" title={`${m.visits} visit${m.visits === 1 ? '' : 's'}`} detail={m.lastVisitAt ? `Last on ${dayText(m.lastVisitAt)}` : null} />
        {m.plan.freezeDays ? (
          <Fact
            icon="snow-outline"
            title={`${m.freezeDaysLeft} of ${m.plan.freezeDays} freeze days left`}
            detail={m.freezes.length ? m.freezes.map((f) => dayRangeText(f.from, f.to)).join(', ') : null}
          />
        ) : null}
      </Facts>

      {m.status === 'confirmed' ? (
        <MemberTrainerSection
          desk
          membershipId={m.id}
          gymId={m.gym.id}
          trainer={m.trainer ?? null}
          canSet={!!m.canSetTrainer && gymCan(gym, 'gym.checkin')}
          save={(pick, idempotencyKey) => GymDeskService.setTrainer(token, m.id, pick, { idempotencyKey })}
          onSaved={reload}
        />
      ) : null}

      <Section title="Money" />
      {m.offline ? <Notice text={`${offlineText(m.offline)}.`} /> : null}
      {m.offline ? null : (
      <>
      <Card>
        <PriceLine label={m.plan.label} amount={m.price.items} />
        {m.price.discount ? <PriceLine label={m.coupon ? `Coupon ${m.coupon.code}` : 'Discount'} amount={m.price.discount} minus /> : null}
        {m.price.platformFee ? <PriceLine label="Platform fee" amount={m.price.platformFee} /> : null}
        <Divider />
        <PriceLine label="Member paid" amount={m.price.total} strong />
      </Card>
      <View style={styles.summary}>
        <Text style={styles.value}>{`Your share ${money(m.vendorShare)}`}</Text>
      </View>
      </>
      )}

      {failure && !asking ? <ErrorBanner message={failure} onRetry={reload} /> : null}
      {mayCancel ? <TextLink muted label={m.offline ? 'Cancel membership' : 'Cancel, refund in full'} onPress={() => setAsking(true)} /> : null}

      <ReasonSheet
        visible={asking}
        title={m.offline ? 'Cancel this membership?' : 'Cancel and refund?'}
        message={
          m.offline
            ? `${m.customer.name} paid you at the gym, so any money is between you and them. Ruxstar refunds nothing.`
            : `It hasn’t started yet. ${m.customer.name} gets back everything they paid, platform fee included, and sees your reason.`
        }
        prompt="Why are you cancelling?"
        placeholder="Like “The gym is closed for renovation that month”"
        confirmLabel="Cancel membership"
        loading={busy === 'cancel'}
        failure={failure}
        onConfirm={(reason) => void cancel(reason)}
        onCancel={() => setAsking(false)}
      />
    </ScreenContainer>
  );
}

/** One membership, for the gym's desk: the member, their dates, visits and money, checking them in by hand and cancelling before the start. */
export function DeskMemberScreen() {
  const token = useAuthToken();
  const { id } = useLocalSearchParams<{ id: string }>();
  const membership = useAsyncResource(() => GymDeskService.membership(token, id), `gym-member|${id}`);
  const gyms = useAsyncResource(() => GymDeskService.gyms(token), 'gym-desk');
  const reloadMembership = membership.reload;
  useRefetchOnFocus(useCallback(() => reloadMembership(), [reloadMembership]));
  const gym = gyms.data?.find((g) => g.id === membership.data?.gym.id) ?? null;
  return membership.data ? (
    <MemberView m={membership.data} gym={gym} reload={membership.reload} />
  ) : (
    <ScreenContainer title="Membership">
      <AsyncBoundary loading={membership.loading} error={membership.error} hasData={false} onRetry={membership.reload} skeletonRows={4}>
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
  value: { ...Typography.bodyStrong, fontSize: 15, color: Brand.text },
  summary: { gap: 4, padding: Spacing.three, borderRadius: Radius.lg, borderWidth: 1, borderColor: Brand.border },
});
