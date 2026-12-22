import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { MultiChoiceChips } from '@/components/ui/MultiChoiceChips';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { TextLink } from '@/components/ui/TextLink';
import { ToggleRow } from '@/components/ui/ToggleRow';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { errorText } from '@/features/events/lib/messages';
import { WeekHours } from '@/features/turf/components/WeekHours';
import { money } from '@/features/vendor/lib/pod';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { keepIdempotencyKey, newIdempotencyKey } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { GymService, VendorGymService } from '@/services/gym-service';
import type { GymFacility, GymRules, VendorGym } from '@/types/gym';
import { FACILITIES, FACILITY } from '../lib/gym';
import { emptyGym, gymDraftOf, gymErrors, toGymInput, type GymDraft } from '../lib/forms';
import { locateMe } from '../lib/locate';

const FACILITY_CHIPS = FACILITIES.map((f) => ({ key: f, label: FACILITY[f].label }));

function Form({ rules, gym, businessId }: { rules: GymRules; gym?: VendorGym; businessId?: string }) {
  const router = useRouter();
  const token = useAuthToken();
  const [draft, setDraft] = useState<GymDraft>(() => (gym ? gymDraftOf(gym) : emptyGym()));
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);
  const [pinProblem, setPinProblem] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const attempt = useRef(newIdempotencyKey());
  const errors = gymErrors(draft);
  const err = (field: keyof typeof errors) => (shown ? errors[field] : undefined);
  const set = <K extends keyof GymDraft>(key: K, value: GymDraft[K]) => setDraft((d) => ({ ...d, [key]: value }));

  const pin = async () => {
    setLocating(true);
    setPinProblem(null);
    const found = await locateMe();
    setLocating(false);
    if ('point' in found) {
      Feedback.success();
      set('point', found.point);
    } else {
      Feedback.error();
      setPinProblem('Couldn’t get your location. Allow location for Ruxstar and try again while you’re at the gym.');
    }
  };

  const save = async () => {
    setShown(true);
    if (Object.keys(errors).length) {
      Feedback.error();
      return;
    }
    setBusy(true);
    setFailure(null);
    try {
      const body = toGymInput(draft);
      if (gym) {
        await VendorGymService.update(token, gym.id, body);
        Feedback.success();
        router.back();
      } else {
        const created = await VendorGymService.create(token, businessId!, body, { idempotencyKey: attempt.current });
        Feedback.success();
        router.replace({ pathname: '/(vendor)/gyms/[id]', params: { id: created.id, fresh: '1' } });
      }
    } catch (e) {
      Feedback.error();
      setFailure(errorText(e));
      if (!keepIdempotencyKey(e)) attempt.current = newIdempotencyKey();
    } finally {
      setBusy(false);
    }
  };

  const footer = <PrimaryButton label={gym ? 'Save changes' : 'Save as draft'} loading={busy} onPress={save} />;

  return (
    <ScreenContainer title={gym ? 'Edit gym' : 'New gym'} footer={footer}>
      <InputField label="Gym name" value={draft.name} onChangeText={(v) => set('name', v)} maxLength={80} placeholder="Like “Iron House Fitness, Madhapur”" error={err('name')} />
      <InputField
        label="About the gym (optional)"
        value={draft.description}
        onChangeText={(v) => set('description', v)}
        multiline
        maxLength={2000}
        showCount
        placeholder="Equipment, classes, batches, what to bring"
        error={err('description')}
      />
      <InputField label="Address" value={draft.address} onChangeText={(v) => set('address', v)} maxLength={300} placeholder="Building, street, area" error={err('address')} />
      <View style={styles.pair}>
        <View style={styles.half}>
          <InputField label="City" value={draft.city} onChangeText={(v) => set('city', v)} maxLength={60} autoCapitalize="words" error={err('city')} />
        </View>
        <View style={styles.half}>
          <InputField label="Pincode (optional)" value={draft.pincode} onChangeText={(v) => set('pincode', v)} keyboardType="number-pad" maxLength={6} error={err('pincode')} />
        </View>
      </View>

      <Text style={styles.label}>Map pin</Text>
      <Text style={styles.hint}>
        {draft.point ? `Pinned at ${draft.point.lat.toFixed(5)}, ${draft.point.lng.toFixed(5)}. People searching near them can find the gym.` : 'Without a pin the gym doesn’t show up when people search near them.'}
      </Text>
      <View style={styles.links}>
        <TextLink label={locating ? 'Finding you…' : draft.point ? 'Pin it where I am now' : 'I’m at the gym: pin it here'} onPress={locating ? () => undefined : pin} />
        {draft.point ? <TextLink muted label="Remove the pin" onPress={() => set('point', null)} /> : null}
      </View>
      {pinProblem ? <ErrorBanner message={pinProblem} /> : null}

      <Text style={styles.label}>What the gym has</Text>
      <MultiChoiceChips options={FACILITY_CHIPS} value={draft.facilities} onChange={(v: GymFacility[]) => set('facilities', v)} />

      <ToggleRow
        title="Women only"
        subtitle="Only women can join. The gym says so on its page."
        icon="woman-outline"
        value={draft.womenOnly}
        onValueChange={(v) => set('womenOnly', v)}
      />

      <Text style={styles.label}>Opening hours</Text>
      <WeekHours hours={draft.hours} onChange={(h) => set('hours', h)} error={err('hours')} />

      <Text style={styles.hint}>
        {`Ruxstar keeps ${rules.commissionBps / 100}% of each membership.${rules.platformFee ? ` Members also pay a ${money(rules.platformFee)} platform fee on paid plans.` : ''}`}
      </Text>
      {gym ? null : <Text style={styles.hint}>It’s saved as a draft. Add photos, plans and trainers, then publish it from the next screen.</Text>}
      {failure ? <ErrorBanner message={failure} /> : null}
    </ScreenContainer>
  );
}

/** Adding a gym for `businessId`, or changing `gymId`'s details. A new gym is saved as a draft. */
export function GymFormScreen({ businessId, gymId: id }: { businessId?: string; gymId?: string }) {
  const token = useAuthToken();
  const rules = useAsyncResource(() => GymService.rules(token), 'gym-rules');
  const gym = useAsyncResource(() => (id ? VendorGymService.get(token, id) : Promise.resolve(null)), id ?? 'new');
  const ready = rules.data && (!id || gym.data);
  return ready ? (
    <Form rules={rules.data!} gym={gym.data ?? undefined} businessId={businessId} />
  ) : (
    <ScreenContainer title={id ? 'Edit gym' : 'New gym'}>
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
  label: { ...Typography.bodyStrong, fontSize: 15, color: Brand.text },
  hint: { ...Typography.caption, color: Brand.textMuted },
  pair: { flexDirection: 'row', gap: Spacing.two },
  half: { flex: 1 },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.three },
});
