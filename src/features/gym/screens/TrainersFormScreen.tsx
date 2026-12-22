import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { errorText } from '@/features/events/lib/messages';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { Feedback } from '@/lib/haptics';
import { GymService, VendorGymService } from '@/services/gym-service';
import type { GymRules, VendorGym } from '@/types/gym';
import { emptyTrainer, toTrainerInputs, trainerDraftOf, trainerErrors, type TrainerDraft } from '../lib/forms';

function Form({ rules, gym }: { rules: GymRules; gym: VendorGym }) {
  const router = useRouter();
  const token = useAuthToken();
  const [drafts, setDrafts] = useState<TrainerDraft[]>(() => gym.trainers.map(trainerDraftOf));
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const errors = drafts.map(trainerErrors);
  const full = drafts.length >= rules.maxTrainers;
  const edit = (i: number, patch: Partial<TrainerDraft>) => setDrafts((all) => all.map((d, j) => (j === i ? { ...d, ...patch } : d)));

  const save = async () => {
    setShown(true);
    if (errors.some((e) => Object.keys(e).length)) {
      Feedback.error();
      return;
    }
    setBusy(true);
    setFailure(null);
    try {
      await VendorGymService.update(token, gym.id, { trainers: toTrainerInputs(drafts) });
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
    <ScreenContainer title="Trainers" footer={<PrimaryButton label="Save trainers" loading={busy} onPress={save} />}>
      <Text style={styles.hint}>Shown on the gym’s page in this order. They don’t get a Ruxstar login from this; invite staff from the team screen.</Text>
      {drafts.map((d, i) => (
        <View key={i} style={styles.card}>
          <InputField label="Name" value={d.name} onChangeText={(v) => edit(i, { name: v })} maxLength={60} autoCapitalize="words" error={shown ? errors[i]!.name : undefined} />
          <InputField
            label="Speciality (optional)"
            value={d.speciality}
            onChangeText={(v) => edit(i, { speciality: v })}
            maxLength={80}
            placeholder="Like “Strength & conditioning”"
            error={shown ? errors[i]!.speciality : undefined}
          />
          <InputField
            label="About (optional)"
            value={d.about}
            onChangeText={(v) => edit(i, { about: v })}
            multiline
            maxLength={500}
            showCount
            placeholder="Certifications, years training people"
            error={shown ? errors[i]!.about : undefined}
          />
          <TextLink muted label="Remove" onPress={() => setDrafts((all) => all.filter((_, j) => j !== i))} />
        </View>
      ))}
      {rules.maxTrainers === 0 ? (
        <Text style={styles.hint}>Ruxstar isn’t showing trainers on gym pages right now.</Text>
      ) : full ? (
        <Text style={styles.hint}>{`That’s the most: ${rules.maxTrainers} trainers.`}</Text>
      ) : (
        <TextLink label={drafts.length ? 'Add another trainer' : 'Add a trainer'} onPress={() => setDrafts((all) => [...all, emptyTrainer()])} />
      )}
      {failure ? <ErrorBanner message={failure} /> : null}
    </ScreenContainer>
  );
}

/** The trainers a gym shows on its page. */
export function TrainersFormScreen({ gymId }: { gymId: string }) {
  const token = useAuthToken();
  const rules = useAsyncResource(() => GymService.rules(token), 'gym-rules');
  const gym = useAsyncResource(() => VendorGymService.get(token, gymId), `vendor-gym|${gymId}`);
  return rules.data && gym.data ? (
    <Form rules={rules.data} gym={gym.data} />
  ) : (
    <ScreenContainer title="Trainers">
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
  card: { gap: Spacing.two, padding: Spacing.three, borderRadius: Radius.lg, borderWidth: 1, borderColor: Brand.border, backgroundColor: Brand.surface },
});
