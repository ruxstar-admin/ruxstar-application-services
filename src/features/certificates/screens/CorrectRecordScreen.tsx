import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ReasonSheet } from '@/components/ui/ReasonSheet';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { Brand, Typography } from '@/constants/theme';
import { errorText } from '@/features/events/lib/messages';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { withActionKey } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { CertificateService } from '@/services/certificate-service';
import type { IssuedCertificate } from '@/types/certificate';
import { RecordForm } from '../components/RecordForm';
import { correctionOf, draftOfRecord, recordErrors } from '../lib/records';

function CorrectForm({ institutionId, record }: { institutionId: string; record: IssuedCertificate }) {
  const router = useRouter();
  const token = useAuthToken();
  const [draft, setDraft] = useState(() => draftOfRecord(record));
  const [uploading, setUploading] = useState(false);
  const [asking, setAsking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const errors = recordErrors(draft);
  const changes = correctionOf(record, draft);
  const problem = Object.values(errors)[0] ?? null;

  const save = async (reason: string) => {
    const body = { ...changes, reason };
    setSaving(true);
    setFailure(null);
    try {
      await withActionKey('certificate-correct', { id: record.id, body }, (idempotencyKey) => CertificateService.correct(token, institutionId, record.id, body, { idempotencyKey }));
      Feedback.success();
      router.back();
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenContainer
      title="Correct record"
      footer={
        <>
          {problem ? <Text style={styles.problem}>{problem}</Text> : null}
          <PrimaryButton
            label="Save correction"
            disabled={!!problem || uploading || !Object.keys(changes).length}
            onPress={() => {
              setFailure(null);
              setAsking(true);
            }}
          />
        </>
      }
    >
      <Text style={styles.lead}>{`${record.student.name} gets the corrected record under the same credential ID. What it said before stays in its history.`}</Text>
      <RecordForm institutionId={institutionId} draft={draft} errors={errors} onChange={setDraft} busy={uploading} onBusy={setUploading} />
      <ReasonSheet
        visible={asking}
        title="Save this correction?"
        message="The student is told, and reads your reason in the record’s history."
        prompt="What was wrong?"
        placeholder="For example, the maths score was typed wrong"
        confirmLabel="Save correction"
        loading={saving}
        failure={failure}
        onConfirm={(reason) => void save(reason)}
        onCancel={() => setAsking(false)}
      />
    </ScreenContainer>
  );
}

/** Corrects a record already issued, with a reason kept in its history. */
export function CorrectRecordScreen() {
  const token = useAuthToken();
  const { id, recordId } = useLocalSearchParams<{ id: string; recordId: string }>();
  const { data, loading, error, reload } = useAsyncResource(() => CertificateService.one(token, id, recordId), recordId);
  if (data) return <CorrectForm institutionId={id} record={data} />;
  return (
    <ScreenContainer title="Correct record">
      <AsyncBoundary loading={loading} error={error} hasData={false} onRetry={reload}>
        {null}
      </AsyncBoundary>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  lead: { ...Typography.body, color: Brand.textMuted },
  problem: { ...Typography.caption, color: Brand.error },
});
