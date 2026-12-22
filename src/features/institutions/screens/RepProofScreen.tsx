import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { Brand, Typography } from '@/constants/theme';
import { errorText } from '@/features/events/lib/messages';
import { useAuthToken } from '@/hooks/use-auth-token';
import { withActionKey } from '@/lib/api-client';
import { ApiError } from '@/lib/api-error';
import { Feedback } from '@/lib/haptics';
import { InstitutionService } from '@/services/institution-service';
import type { UploadedPhoto } from '../components/PhotoPicker';
import { ProofFields } from '../components/ProofFields';
import { checkProof, proofBody, type ProofDraft } from '../lib/institution';

/** A representative Ruxstar hasn't verified sends their own proof; after a turn-down it asks Ruxstar to check again. */
export function RepProofScreen() {
  const router = useRouter();
  const token = useAuthToken();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [draft, setDraft] = useState<ProofDraft>({ designation: '', officialEmail: '', proof: '' });
  const [photos, setPhotos] = useState<UploadedPhoto[]>([]);
  const [shown, setShown] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const errors = checkProof(draft);

  const submit = async () => {
    setShown(true);
    if (Object.keys(errors).length) return;
    setSaving(true);
    setFailure(null);
    const body = proofBody(draft, photos.map((p) => p.id));
    try {
      await withActionKey('institution-proof', { id, body }, (idempotencyKey) => InstitutionService.sendMyProof(token, id, body, { idempotencyKey }));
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
    <ScreenContainer title="Your proof" footer={<PrimaryButton label="Send to Ruxstar" onPress={submit} loading={saving} />}>
      <Text style={styles.lead}>Tell Ruxstar your role at the institution and how to check it. Photos you sent before stay unless you add new ones.</Text>
      <ProofFields
        draft={draft}
        errors={shown ? errors : {}}
        photos={photos}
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
