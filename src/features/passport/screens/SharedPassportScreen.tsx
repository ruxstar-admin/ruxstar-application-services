import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { RecordBody } from '@/features/certificates/components/RecordView';
import { CERT_STATUS } from '@/features/certificates/lib/certificates';
import { Notice } from '@/features/coaching/components/Parts';
import { errorText } from '@/features/events/lib/messages';
import { PersonRow } from '@/features/institutions/components/PersonRow';
import { dayText, sentence } from '@/features/institutions/lib/institution';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { ApiError } from '@/lib/api-error';
import { PassportShareService } from '@/services/passport-share-service';
import { EntryBody } from '../components/EntryBody';
import { VerificationTag } from '../components/PassportRow';
import { SharedFile } from '../components/SharedFile';
import { Watermark } from '../components/Watermark';
import { momentText } from '../lib/share';

/** Someone's temporary passport share. It loads once and not on focus: every load is a view its owner sees. */
export function SharedPassportScreen() {
  const router = useRouter();
  const authToken = useAuthToken();
  const { token } = useLocalSearchParams<{ token: string }>();
  const { data, loading, error, reload } = useAsyncResource(() => PassportShareService.open(authToken, token), token);
  // Not started, over, revoked or never real: trying again won't help.
  const closed = !data && error instanceof ApiError && (error.kind === 'not_found' || error.kind === 'forbidden');

  return (
    <View style={styles.fill}>
      <ScreenContainer title="Shared passport">
        {closed ? (
          <EmptyState
            icon="lock-closed-outline"
            title="This share can’t be opened"
            message={errorText(error)}
            actionLabel="Open another"
            onAction={() => router.replace('/(customer)/passport/open')}
          />
        ) : (
          <AsyncBoundary loading={loading} error={error} hasData={!!data} onRetry={reload}>
            {data ? (
              <>
                <PersonRow
                  person={data.owner}
                  lines={[data.share.label, `Open until ${momentText(data.share.endsAt)}`]}
                  onPress={data.owner.username ? () => router.push({ pathname: '/(customer)/user/[id]', params: { id: data.owner.username! } }) : undefined}
                />
                <Notice text={`${data.share.allowDownload ? 'Downloads are allowed.' : 'View only.'} ${data.owner.name} can see that you opened this.`} />
                <Notice tone="warning" text={data.watermark.screenshotNotice} />
                {data.records.map((r) => (
                  <View key={r.id} style={styles.item}>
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
                    {r.pdf ? <SharedFile shareToken={token} item={{ type: 'records', id: r.id }} file={r.pdf} allowDownload={data.share.allowDownload} /> : null}
                    <TextLink label="Check it with the college" onPress={() => router.push({ pathname: '/(customer)/certificate/[credentialId]', params: { credentialId: r.credentialId } })} />
                  </View>
                ))}
                {data.entries.map((e) => (
                  <View key={e.id} style={styles.item}>
                    <EntryBody entry={e} />
                    {e.attachment ? <SharedFile shareToken={token} item={{ type: 'entries', id: e.id }} file={e.attachment} allowDownload={data.share.allowDownload} /> : null}
                  </View>
                ))}
                {data.records.length || data.entries.length ? null : <Text style={styles.small}>Everything in this share has been deleted.</Text>}
              </>
            ) : null}
          </AsyncBoundary>
        )}
      </ScreenContainer>
      {data ? <Watermark text={data.watermark.text} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: Brand.bg },
  item: { gap: Spacing.three, paddingBottom: Spacing.four },
  small: { ...Typography.caption, color: Brand.textMuted },
});
