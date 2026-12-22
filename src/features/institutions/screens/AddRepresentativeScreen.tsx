import { useMemo, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { Brand, Typography } from '@/constants/theme';
import { errorText } from '@/features/events/lib/messages';
import { PersonSearch } from '@/features/team/components/PersonSearch';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { withActionKey } from '@/lib/api-client';
import { ApiError } from '@/lib/api-error';
import { Feedback } from '@/lib/haptics';
import { InstitutionService } from '@/services/institution-service';
import type { Contact } from '@/types/chat';
import type { UploadedPhoto } from '../components/PhotoPicker';
import { ProofFields } from '../components/ProofFields';
import { checkProof, proofBody, type ProofDraft } from '../lib/institution';

const COPY = {
  search: 'Who to add',
  picked: 'Adding',
  pickedHint: 'Ruxstar checks them before they can run the page. They can send their own proof too.',
  taken: 'Already added',
};

/** A verified representative adds someone else, with their role and proof, for Ruxstar to check. */
export function AddRepresentativeScreen() {
  const router = useRouter();
  const token = useAuthToken();
  const { id } = useLocalSearchParams<{ id: string }>();
  const reps = useAsyncResource(() => InstitutionService.representatives(token, id), id);
  const taken = useMemo(
    () => new Set((reps.data?.items ?? []).filter((r) => r.status === 'pending' || r.status === 'verified').map((r) => r.user.id)),
    [reps.data],
  );
  const [person, setPerson] = useState<Contact | null>(null);
  const [draft, setDraft] = useState<ProofDraft>({ designation: '', officialEmail: '', proof: '' });
  const [photos, setPhotos] = useState<UploadedPhoto[]>([]);
  const [shown, setShown] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const errors = checkProof(draft);

  const submit = async () => {
    setShown(true);
    if (!person || Object.keys(errors).length) return;
    setSaving(true);
    setFailure(null);
    const body = { userId: person.id, ...proofBody(draft, photos.map((p) => p.id)) };
    try {
      await withActionKey('institution-add-rep', { id, body }, (idempotencyKey) => InstitutionService.addRepresentative(token, id, body, { idempotencyKey }));
      Feedback.success();
      router.back();
    } catch (err) {
      Feedback.error();
      if (err instanceof ApiError && err.detailFor('proofPhotoIds')) setPhotos([]);
      setFailure(errorText(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenContainer title="Add a representative" footer={<PrimaryButton label="Send to Ruxstar" onPress={submit} loading={saving} disabled={!person} />}>
      <Text style={styles.lead}>Someone else who speaks for the institution, like a vice principal or placement officer.</Text>
      <PersonSearch picked={person} onPick={setPerson} taken={taken} copy={COPY} />
      <ProofFields
        draft={draft}
        errors={shown ? errors : {}}
        photos={photos}
        whose="their"
        onChange={(field, value) => setDraft((d) => ({ ...d, [field]: value }))}
        onPhotos={setPhotos}
      />
      {failure ? <ErrorBanner message={failure} /> : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  lead: { ...Typography.body, color: Brand.textMuted },
});
