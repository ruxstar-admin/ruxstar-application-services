import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Typography } from '@/constants/theme';
import { Notice } from '@/features/coaching/components/Parts';
import { errorText } from '@/features/events/lib/messages';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { withActionKey } from '@/lib/api-client';
import { ApiError } from '@/lib/api-error';
import { Feedback } from '@/lib/haptics';
import { InstitutionService } from '@/services/institution-service';
import type { MyRep } from '@/types/institution';
import type { UploadedPhoto } from '../components/PhotoPicker';
import { ProofFields } from '../components/ProofFields';
import { checkProof, proofDraftOf, repNotice, repProofBody, type ProofDraft } from '../lib/institution';

function Form({ rep, institutionId }: { rep: MyRep; institutionId: string }) {
  const router = useRouter();
  const token = useAuthToken();
  const [draft, setDraft] = useState<ProofDraft>(() => proofDraftOf(rep));
  /** Null while the photos Ruxstar has stay; a list once you replace them. */
  const [photos, setPhotos] = useState<UploadedPhoto[] | null>(null);
  const [shown, setShown] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const errors = checkProof(draft);
  const open = rep.status === 'pending' || rep.status === 'rejected';
  const notice = repNotice(rep.status, rep.reason);

  const submit = async () => {
    setShown(true);
    if (Object.keys(errors).length) return;
    setSaving(true);
    setFailure(null);
    const body = repProofBody(draft, photos?.map((p) => p.id));
    try {
      await withActionKey('institution-proof', { id: institutionId, body }, (idempotencyKey) =>
        InstitutionService.sendMyProof(token, institutionId, body, { idempotencyKey }),
      );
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
    <ScreenContainer title="Your proof" footer={open ? <PrimaryButton label={rep.status === 'rejected' ? 'Ask Ruxstar again' : 'Send to Ruxstar'} onPress={submit} loading={saving} /> : undefined}>
      {notice ? <Notice tone={notice.tone} text={notice.text} /> : <Notice tone="success" text="Ruxstar verified you. Your proof can’t change now." />}
      {open ? <Text style={styles.lead}>Tell Ruxstar your role at the institution and how to check it.</Text> : null}
      {open ? (
        <ProofFields
          draft={draft}
          errors={shown ? errors : {}}
          photos={photos ?? []}
          kept={photos ? null : rep.proofPhotos}
          onChange={(field, value) => setDraft((d) => ({ ...d, [field]: value }))}
          onPhotos={setPhotos}
          onReplace={() => setPhotos([])}
        />
      ) : null}
      {open && photos && rep.proofPhotos.length ? <TextLink muted label="Keep the photos I sent before" onPress={() => setPhotos(null)} /> : null}
      {failure ? <ErrorBanner message={failure} /> : null}
    </ScreenContainer>
  );
}

/** A representative Ruxstar hasn't verified sees and changes their own proof; after a turn-down it asks Ruxstar to check again. */
export function RepProofScreen() {
  const token = useAuthToken();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading, error, reload } = useAsyncResource(() => InstitutionService.myRepresentative(token, id), id);
  return data ? (
    <Form rep={data} institutionId={id} />
  ) : (
    <ScreenContainer title="Your proof">
      <AsyncBoundary loading={loading} error={error} hasData={false} onRetry={reload} skeletonRows={4}>
        {null}
      </AsyncBoundary>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  lead: { ...Typography.body, color: Brand.textMuted },
});
