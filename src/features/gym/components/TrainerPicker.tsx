import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { KeyedSelectField } from '@/components/ui/KeyedSelectField';
import { MultiChoiceChips } from '@/components/ui/MultiChoiceChips';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { Skeleton } from '@/components/ui/Skeleton';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { Fact, Facts, Section } from '@/features/coaching/components/Parts';
import { errorText } from '@/features/events/lib/messages';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { withActionKey } from '@/lib/api-client';
import { clockText } from '@/lib/booking/slots';
import { Feedback } from '@/lib/haptics';
import { GymService } from '@/services/gym-service';
import type { GymDetail, MemberTrainer, TrainerPick } from '@/types/gym';
import { TRAINING, WEEK, pickOf, trainerDraftFor, trainingTimes, type TrainerDraft } from '../lib/trainer';

const NONE = 'none';
const HOW_OFTEN = TRAINING.map((t) => ({ key: t.value, label: t.label }));
const WEEKDAYS = WEEK.map((w) => ({ key: String(w.day), label: w.label }));
const DATES = Array.from({ length: 28 }, (_, i) => ({ key: String(i + 1), label: String(i + 1) }));

/** Who trains the member, how often and at what time. */
export function TrainerFields({ gym, draft, onChange, none }: { gym: Pick<GymDetail, 'trainers' | 'hours'>; draft: TrainerDraft; onChange: (next: TrainerDraft) => void; none?: boolean }) {
  const times = trainingTimes(gym.hours, draft.every, draft.weekdays);
  const set = (next: Partial<TrainerDraft>) => onChange({ ...draft, ...next });
  const who = [...(none ? [{ key: NONE, label: 'No trainer' }] : []), ...gym.trainers.map((t) => ({ key: t.id, label: t.speciality ? `${t.name} · ${t.speciality}` : t.name }))];
  return (
    <View style={styles.box}>
      <ChoiceChips options={who} value={draft.trainerId || NONE} onChange={(v) => set({ trainerId: v === NONE ? '' : v })} />
      {draft.trainerId ? (
        <>
          <ChoiceChips secondary options={HOW_OFTEN} value={draft.every} onChange={(every) => set({ every })} />
          {draft.every === 'week' ? <MultiChoiceChips options={WEEKDAYS} value={draft.weekdays.map(String)} onChange={(v) => set({ weekdays: v.map(Number) })} /> : null}
          {draft.every === 'month' ? <KeyedSelectField label="Date each month" value={String(draft.date)} options={DATES} onChange={(v) => set({ date: Number(v) })} /> : null}
          {times.length ? (
            <KeyedSelectField label="Time" value={times.includes(draft.time) ? draft.time : ''} options={times.map((t) => ({ key: t, label: clockText(t) }))} onChange={(time) => set({ time })} />
          ) : (
            <Text style={styles.small}>The gym has no time open on all of these days. Pick fewer days.</Text>
          )}
        </>
      ) : null}
    </View>
  );
}

/** The trainer on a membership, with changing it: for the member, and for the gym's desk. */
export function MemberTrainerSection({
  membershipId,
  gymId,
  trainer,
  canSet,
  desk,
  save,
  onSaved,
}: {
  membershipId: string;
  gymId: string;
  trainer: MemberTrainer | null;
  canSet: boolean;
  desk?: boolean;
  save: (pick: TrainerPick | null, idempotencyKey: string) => Promise<unknown>;
  onSaved: () => void;
}) {
  const token = useAuthToken();
  const [draft, setDraft] = useState<TrainerDraft | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const open = !!draft;
  const gym = useAsyncResource<GymDetail | null>(() => (open ? GymService.get(token, gymId) : Promise.resolve(null)), open ? `trainers|${gymId}` : 'closed');
  if (!trainer && !canSet) return null;
  const pick = draft && gym.data ? pickOf(draft, gym.data.trainers, gym.data.hours) : null;

  const send = async (next: TrainerPick | null) => {
    setBusy(true);
    setFailure(null);
    try {
      await withActionKey('gym-trainer', { id: membershipId, next }, (key) => save(next, key));
      Feedback.success();
      setDraft(null);
      onSaved();
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Section title="Trainer" />
      {trainer ? (
        <Facts>
          <Fact icon="barbell-outline" title={trainer.name} detail={[trainer.when, trainer.by === 'gym' ? (desk ? 'Set by the gym' : 'Set by your gym') : desk ? 'Picked by the member' : null].filter(Boolean).join('\n')} />
        </Facts>
      ) : (
        <Text style={styles.small}>{desk ? 'No trainer yet.' : 'You haven’t picked a trainer.'}</Text>
      )}
      {failure ? <ErrorBanner message={failure} /> : null}
      {!canSet ? null : draft ? (
        <View style={styles.box}>
          {gym.data ? (
            gym.data.trainers.length ? (
              <TrainerFields gym={gym.data} draft={draft} onChange={setDraft} />
            ) : (
              <Text style={styles.small}>This gym lists no trainers now.</Text>
            )
          ) : gym.error ? (
            <ErrorBanner message={errorText(gym.error)} onRetry={gym.reload} />
          ) : (
            <Skeleton height={48} radius={12} />
          )}
          <PrimaryButton label="Save trainer" loading={busy} disabled={!pick} onPress={() => void send(pick)} />
          {trainer ? <TextLink muted label="Remove trainer" onPress={() => void send(null)} /> : null}
          <TextLink muted label="Not now" onPress={() => setDraft(null)} />
        </View>
      ) : (
        <PrimaryButton label={trainer ? 'Change trainer or time' : desk ? 'Assign a trainer' : 'Pick a trainer'} variant="outline" onPress={() => setDraft(trainerDraftFor(trainer))} />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  box: { gap: Spacing.three },
  small: { ...Typography.caption, fontSize: 14, color: Brand.textMuted },
});
