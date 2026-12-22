import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { Stepper } from '@/components/ui/Stepper';
import { ToggleRow } from '@/components/ui/ToggleRow';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { errorText } from '@/features/events/lib/messages';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { Feedback } from '@/lib/haptics';
import { GymService, VendorGymService } from '@/services/gym-service';
import type { GymRules, PlanKind, VendorGym } from '@/types/gym';
import { PLAN_LABEL, isMonthly } from '../lib/gym';
import { planDraftsOf, planErrors, toPlanInputs, type PlanDraft } from '../lib/forms';

const days = (n: number) => `${n} day${n === 1 ? '' : 's'}`;

const WHAT: Record<PlanKind, string> = {
  month_1: 'Runs a calendar month from the day it starts.',
  month_3: 'Three calendar months. Members see the price per month too.',
  month_6: 'Six calendar months.',
  month_12: 'A year from the day it starts.',
  day_pass: 'One day, for visitors.',
  trial: 'Once per person at this gym. 0 makes it free.',
};

function PlanCard({ draft, rules, error, onChange }: { draft: PlanDraft; rules: GymRules; error?: string; onChange: (d: PlanDraft) => void }) {
  const set = <K extends keyof PlanDraft>(key: K, value: PlanDraft[K]) => onChange({ ...draft, [key]: value });
  const title = draft.kind === 'trial' ? 'Trial' : PLAN_LABEL[draft.kind];
  return (
    <View style={styles.card}>
      <ToggleRow title={title} subtitle={draft.on ? 'On sale' : draft.saved ? 'Off sale: members already on it keep it' : WHAT[draft.kind]} value={draft.on} onValueChange={(v) => set('on', v)} />
      {draft.on || draft.saved ? (
        <View style={styles.body}>
          <Text style={styles.hint}>{WHAT[draft.kind]}</Text>
          <InputField label="Price (₹)" value={draft.price} onChangeText={(v) => set('price', v)} keyboardType="decimal-pad" maxLength={9} placeholder={draft.kind === 'trial' ? '0' : 'Like 1500'} error={error} />
          {isMonthly(draft.kind) && rules.maxFreezeDays > 0 ? (
            <View style={styles.stepRow}>
              <Text style={styles.stepText}>{draft.freezeDays ? `Members can freeze it for ${days(draft.freezeDays)}` : 'No freezing'}</Text>
              <Stepper label="Freeze days" value={draft.freezeDays} min={0} max={rules.maxFreezeDays} onChange={(v) => set('freezeDays', v)} />
            </View>
          ) : null}
          {draft.kind === 'trial' ? (
            <View style={styles.stepRow}>
              <Text style={styles.stepText}>{`Lasts ${days(draft.days)}`}</Text>
              <Stepper label="Trial days" value={draft.days} min={1} max={rules.maxTrialDays} onChange={(v) => set('days', v)} />
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

function Form({ rules, gym }: { rules: GymRules; gym: VendorGym }) {
  const router = useRouter();
  const token = useAuthToken();
  const [drafts, setDrafts] = useState<PlanDraft[]>(() => planDraftsOf(gym.plans));
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const errors = planErrors(drafts, rules);

  const save = async () => {
    setShown(true);
    if (Object.keys(errors).length) {
      Feedback.error();
      return;
    }
    setBusy(true);
    setFailure(null);
    try {
      await VendorGymService.update(token, gym.id, { plans: toPlanInputs(drafts) });
      Feedback.success();
      router.back();
    } catch (e) {
      Feedback.error();
      setFailure(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScreenContainer title="Plans" footer={<PrimaryButton label="Save plans" loading={busy} onPress={save} />}>
      <Text style={styles.hint}>
        Members pick a plan and the day it starts. Changing a price only changes what new members pay; members already on a plan keep theirs.
      </Text>
      {drafts.map((d, i) => (
        <PlanCard key={d.kind} draft={d} rules={rules} error={shown ? errors[d.kind] : undefined} onChange={(next) => setDrafts((all) => all.map((x, j) => (j === i ? next : x)))} />
      ))}
      {drafts.some((d) => d.on) ? null : <Text style={styles.hint}>Put at least one plan on sale so people can join.</Text>}
      {failure ? <ErrorBanner message={failure} /> : null}
    </ScreenContainer>
  );
}

/** A gym's plans: which are on sale, their prices, freeze days and the trial's length. */
export function PlansFormScreen({ gymId }: { gymId: string }) {
  const token = useAuthToken();
  const rules = useAsyncResource(() => GymService.rules(token), 'gym-rules');
  const gym = useAsyncResource(() => VendorGymService.get(token, gymId), `vendor-gym|${gymId}`);
  return rules.data && gym.data ? (
    <Form rules={rules.data} gym={gym.data} />
  ) : (
    <ScreenContainer title="Plans">
      <AsyncBoundary
        loading={rules.loading || gym.loading}
        error={rules.error ?? gym.error}
        hasData={false}
        onRetry={() => {
          rules.reload();
          gym.reload();
        }}
        skeletonRows={4}
      >
        {null}
      </AsyncBoundary>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  hint: { ...Typography.caption, color: Brand.textMuted },
  card: { borderRadius: Radius.lg, borderWidth: 1, borderColor: Brand.border, backgroundColor: Brand.surface, overflow: 'hidden' },
  body: { gap: Spacing.two, paddingHorizontal: Spacing.three, paddingBottom: Spacing.three },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  stepText: { ...Typography.body, fontSize: 15, color: Brand.text, flex: 1 },
});
