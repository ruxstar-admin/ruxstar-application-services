import { useState } from 'react';
import { ReasonSheet } from '@/components/ui/ReasonSheet';
import { errorText } from '@/features/events/lib/messages';
import { useAuthToken } from '@/hooks/use-auth-token';
import { withActionKey } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { CertificateService } from '@/services/certificate-service';
import type { IssuedCertificate } from '@/types/certificate';

/** Revokes `record` with a reason the student reads. Open while there is one. */
export function RevokeSheet({
  institutionId,
  record,
  onDone,
  onCancel,
}: {
  institutionId: string;
  record: IssuedCertificate | null;
  onDone: (after: IssuedCertificate) => void;
  onCancel: () => void;
}) {
  const token = useAuthToken();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const revoke = async (reason: string) => {
    if (!record) return;
    setBusy(true);
    setFailure(null);
    try {
      const after = await withActionKey('certificate-revoke', { id: record.id, reason }, (idempotencyKey) =>
        CertificateService.revoke(token, institutionId, record.id, reason, { idempotencyKey }),
      );
      Feedback.success();
      onDone(after);
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ReasonSheet
      visible={!!record}
      title="Revoke this record?"
      message={`It leaves ${record?.student.name ?? 'their'}’s profile, and checks of ${record?.credentialId ?? 'its credential ID'} say it was revoked. It can’t be undone; issue a new one instead.`}
      prompt="Why?"
      placeholder="For example, issued to the wrong student"
      confirmLabel="Revoke"
      loading={busy}
      failure={failure}
      onConfirm={(reason) => void revoke(reason)}
      onCancel={() => {
        setFailure(null);
        onCancel();
      }}
    />
  );
}
