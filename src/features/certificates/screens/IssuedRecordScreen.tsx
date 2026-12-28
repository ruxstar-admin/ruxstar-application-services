import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { Badge } from '@/components/ui/Badge';
import { DetailLine } from '@/components/ui/DetailLine';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { ListRow } from '@/components/ui/ListRow';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { Notice, Section } from '@/features/coaching/components/Parts';
import { PersonRow } from '@/features/institutions/components/PersonRow';
import { dayText, sentence } from '@/features/institutions/lib/institution';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { useOpenFile } from '@/hooks/use-open-file';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { CertificateService } from '@/services/certificate-service';
import { PdfRow, RecordBody, VersionHistory } from '../components/RecordView';
import { RevokeSheet } from '../components/RevokeSheet';
import { CERT_STATUS } from '../lib/certificates';

/** One record an institution issued, for its representatives: that it reached the student, its history, correcting and revoking it. */
export function IssuedRecordScreen() {
  const router = useRouter();
  const token = useAuthToken();
  const { id, recordId, issued } = useLocalSearchParams<{ id: string; recordId: string; issued?: string }>();
  const { data: r, loading, error, reload, setData } = useAsyncResource(() => CertificateService.one(token, id, recordId), recordId);
  useRefetchOnFocus(reload);
  const file = useOpenFile();
  const [revoking, setRevoking] = useState(false);

  return (
    <ScreenContainer title="Issued record">
      <AsyncBoundary loading={loading} error={error} hasData={!!r} onRetry={reload}>
        {r ? (
          <>
            {issued && r.status === 'valid' ? <Notice tone="success" text={`Issued. It’s in ${r.student.name}’s passport, and they’ve been told.`} /> : null}
            <RecordBody
              record={r}
              issuer={r.issuer.name}
              college={r.college.name}
              photo={r.file}
              credentialId={r.credentialId}
              badge={<Badge label={CERT_STATUS[r.status].label} tone={CERT_STATUS[r.status].tone} />}
            >
              {r.status === 'revoked' ? <Notice tone="error" text={sentence(`Revoked${r.revokedAt ? ` on ${dayText(r.revokedAt)}` : ''}`, r.revokeReason)} /> : null}
            </RecordBody>
            {r.pdf ? <PdfRow pdf={r.pdf} busy={file.opening} onPress={() => void file.open(() => CertificateService.file(token, id, recordId), r.pdf!)} /> : null}
            {file.failure ? <ErrorBanner message={file.failure} /> : null}

            <Section title="Student" />
            <PersonRow person={r.student} lines={[r.shown ? 'Shows it on their profile' : 'Keeps it private']} />
            <View style={styles.facts}>
              <DetailLine label="Delivery" value={`Delivered to their passport on ${dayText(r.createdAt)}`} />
            </View>

            {r.internalNotes ? (
              <>
                <Section title="Your college only" />
                <Text style={styles.notes}>{r.internalNotes}</Text>
              </>
            ) : null}
            <VersionHistory versions={r.versions} />

            {r.status === 'valid' ? (
              <View style={styles.actions}>
                <PrimaryButton
                  label="Correct it"
                  variant="outline"
                  onPress={() => router.push({ pathname: '/(customer)/community/college/[id]/certificates/[recordId]/correct', params: { id, recordId } })}
                />
                <ListRow icon="close-circle-outline" title="Revoke" destructive onPress={() => setRevoking(true)} />
              </View>
            ) : null}
          </>
        ) : null}
      </AsyncBoundary>
      <RevokeSheet
        institutionId={id}
        record={revoking ? (r ?? null) : null}
        onDone={(after) => {
          setData(after);
          setRevoking(false);
        }}
        onCancel={() => setRevoking(false)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  facts: { padding: Spacing.one, paddingTop: Spacing.two },
  notes: { ...Typography.body, color: Brand.text },
  actions: { gap: Spacing.two, marginTop: Spacing.four },
});
