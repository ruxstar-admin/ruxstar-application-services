import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { Badge } from '@/components/ui/Badge';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { ListRow } from '@/components/ui/ListRow';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { ToggleRow } from '@/components/ui/ToggleRow';
import { WEBSITE_URL } from '@/constants/config';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { PdfRow, RecordBody, VersionHistory } from '@/features/certificates/components/RecordView';
import { CERT_STATUS } from '@/features/certificates/lib/certificates';
import { Notice, Section } from '@/features/coaching/components/Parts';
import { errorText } from '@/features/events/lib/messages';
import { dayText, sentence } from '@/features/institutions/lib/institution';
import { QrCode } from '@/features/kyc/components/QrCode';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { useOpenFile } from '@/hooks/use-open-file';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { Feedback } from '@/lib/haptics';
import { CertificateService } from '@/services/certificate-service';
import { PassportService } from '@/services/passport-service';
import { VerificationTag } from '../components/PassportRow';

/** A record your college issued you: everything on it, its private PDF, its check code, and who sees it. */
export function RecordScreen() {
  const router = useRouter();
  const token = useAuthToken();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: r, loading, error, reload, setData } = useAsyncResource(() => PassportService.record(token, id), id);
  useRefetchOnFocus(reload);
  const file = useOpenFile();
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const problem = failure ?? file.failure;

  const show = async (on: boolean) => {
    if (!r || saving) return;
    setSaving(true);
    setFailure(null);
    try {
      const { shown } = await CertificateService.setShown(token, id, on);
      Feedback.success();
      setData((prev) => ({ ...(prev ?? r), shown }));
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenContainer title="Passport record">
      <AsyncBoundary loading={loading} error={error} hasData={!!r} onRetry={reload}>
        {r ? (
          <>
            {problem ? <ErrorBanner message={problem} /> : null}
            <RecordBody
              record={r}
              issuer={r.issuer.name}
              college={r.college.name}
              photo={r.file}
              credentialId={r.credentialId}
              badge={<Badge label={CERT_STATUS[r.status].label} tone={CERT_STATUS[r.status].tone} />}
            >
              {r.status === 'revoked' ? (
                <Notice tone="error" text={sentence(`The college revoked this${r.revokedAt ? ` on ${dayText(r.revokedAt)}` : ''}`, r.revokeReason)} />
              ) : (
                <VerificationTag verification={r.verification} />
              )}
            </RecordBody>
            {r.pdf ? <PdfRow pdf={r.pdf} busy={file.opening} onPress={() => void file.open(() => PassportService.recordFile(token, id), r.pdf!)} /> : null}

            <Section title="Prove it’s real" />
            <View style={styles.qr}>
              <QrCode value={`${WEBSITE_URL}/certificates/verify/${encodeURIComponent(r.credentialId)}`} size={176} label="QR code to check this record" />
            </View>
            <Text style={styles.small}>Anyone can scan this to check the record on ruxstar.com. It doesn’t show your marks, feedback or PDF.</Text>
            <ListRow
              icon="shield-checkmark-outline"
              title="See what the check shows"
              onPress={() => router.push({ pathname: '/(customer)/certificate/[credentialId]', params: { credentialId: r.credentialId } })}
            />

            {r.status === 'valid' ? (
              <>
                <Section title="Who can see this" />
                <ToggleRow
                  icon={r.shown ? 'eye-outline' : 'eye-off-outline'}
                  title="Show on my profile"
                  subtitle={r.shown ? 'Anyone who opens your profile sees it' : 'Only you and your college see it'}
                  value={r.shown}
                  onValueChange={(on) => void show(on)}
                />
                <ListRow
                  icon="qr-code-outline"
                  title="Share with a temporary QR"
                  subtitle="With its marks, feedback and PDF, for a time you set"
                  onPress={() => router.push({ pathname: '/(customer)/passport/shares/new', params: { recordId: id } })}
                />
              </>
            ) : null}
            <VersionHistory versions={r.versions} />
          </>
        ) : null}
      </AsyncBoundary>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  qr: { alignSelf: 'center', padding: Spacing.two, borderRadius: Radius.lg, backgroundColor: '#FFFFFF' },
  small: { ...Typography.caption, color: Brand.textMuted },
});
