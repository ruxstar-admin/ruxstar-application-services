import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { Brand, Typography } from '@/constants/theme';
import { errorText } from '@/features/events/lib/messages';
import { useAuthToken } from '@/hooks/use-auth-token';
import { withActionKey } from '@/lib/api-client';
import { istDayKey } from '@/lib/booking/days';
import { addDays } from '@/lib/dates';
import { Feedback } from '@/lib/haptics';
import { GymDeskService } from '@/services/gym-service';
import type { PaidBy, PlanKind } from '@/types/gym';
import { DayPicker } from '../components/DayPicker';
import { emptyMember, memberErrors, toMemberInput } from '../lib/member';
import { PLAN_KINDS, PLAN_LABEL } from '../lib/gym';

const PLANS = PLAN_KINDS.filter((k) => k !== 'trial').map((key) => ({ key, label: PLAN_LABEL[key] }));
const METHODS: { key: PaidBy; label: string }[] = [
  { key: 'cash', label: 'Cash' },
  { key: 'upi', label: 'UPI' },
  { key: 'card', label: 'Card' },
];
/** How far back a plan that's still running can have started, and how far ahead one can start. */
const DAYS_BACK = 365;
const DAYS_AHEAD = 60;

/** Adding someone who joined and paid at the gym, so they're on the members list and can check in. Same as the website. */
export function AddMemberScreen() {
  const router = useRouter();
  const token = useAuthToken();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [today] = useState(() => istDayKey(Date.now()));
  const [draft, setDraft] = useState(() => emptyMember(today));
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const errors = memberErrors(draft);
  const set = <K extends keyof typeof draft>(key: K, value: (typeof draft)[K]) => setDraft((d) => ({ ...d, [key]: value }));

  const add = async () => {
    setShown(true);
    if (Object.keys(errors).length) return Feedback.error();
    setBusy(true);
    setFailure(null);
    const body = toMemberInput(draft);
    try {
      const member = await withActionKey('gym-add-member', { id, ...body }, (idempotencyKey) => GymDeskService.addOffline(token, id, body, { idempotencyKey }));
      Feedback.success();
      router.replace({ pathname: '/(customer)/gym-desk/member/[id]', params: { id: member.id } });
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
      setBusy(false);
    }
  };

  return (
    <ScreenContainer title="Add a member" footer={<PrimaryButton label="Add member" loading={busy} onPress={() => void add()} />}>
      <Text style={styles.text}>
        For someone who paid at the gym. No money moves on Ruxstar. If they have a Ruxstar account with this number, or make one later, the membership and pass show there.
      </Text>
      <InputField label="Name" value={draft.name} onChangeText={(v) => set('name', v)} maxLength={80} error={shown ? errors.name : undefined} />
      <InputField label="Mobile number" value={draft.phone} onChangeText={(v) => set('phone', v.replace(/\D/g, '').slice(0, 10))} keyboardType="number-pad" error={shown ? errors.phone : undefined} />
      <Text style={styles.label}>Plan</Text>
      <ChoiceChips options={PLANS} value={draft.plan} onChange={(v: PlanKind) => set('plan', v)} />
      <Text style={styles.label}>Started on</Text>
      <DayPicker first={addDays(today, -DAYS_BACK)} last={addDays(today, DAYS_AHEAD)} value={draft.startDate} onChange={(v) => set('startDate', v)} note="can start" />
      <Text style={styles.text}>Can be in the past, if the plan isn’t over</Text>
      <InputField label="Amount paid (₹, optional)" value={draft.paid} onChangeText={(v) => set('paid', v)} keyboardType="decimal-pad" maxLength={9} hint="For your records" error={shown ? errors.paid : undefined} />
      <Text style={styles.label}>Paid by</Text>
      <ChoiceChips options={METHODS} value={draft.method} onChange={(v: PaidBy) => set('method', v)} />
      {failure ? <ErrorBanner message={failure} /> : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  label: { ...Typography.bodyStrong, fontSize: 15, color: Brand.text },
  text: { ...Typography.caption, fontSize: 14, color: Brand.textMuted },
});
