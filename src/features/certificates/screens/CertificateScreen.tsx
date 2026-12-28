import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { Badge } from '@/components/ui/Badge';
import { DetailLine } from '@/components/ui/DetailLine';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { Card, Notice } from '@/features/coaching/components/Parts';
import { dayText } from '@/features/institutions/lib/institution';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { CertificateService } from '@/services/certificate-service';
import { CERT_STATUS, dayOf } from '../lib/certificates';
import { KINDS } from '../lib/records';

/** A certificate checked by its credential ID: who it was issued to, by whom and when, and whether the college revoked it. */
export function CertificateScreen() {
  const router = useRouter();
  const token = useAuthToken();
  const { credentialId } = useLocalSearchParams<{ credentialId: string }>();
  const check = useAsyncResource(() => CertificateService.verify(token, credentialId), credentialId);
  const c = check.data;
  const logo = c?.issuer.logo;

  return (
    <ScreenContainer title="Certificate">
      <AsyncBoundary loading={check.loading && !c} error={check.error} hasData={!!c} onRetry={check.reload}>
        {c ? (
          <>
            <Card>
              <View style={styles.top}>
                <View style={styles.logo}>
                  {logo ? (
                    <Image source={{ uri: logo.smaller?.[0]?.url ?? logo.url }} style={StyleSheet.absoluteFill} contentFit="cover" accessible={false} />
                  ) : (
                    <Ionicons name="ribbon-outline" size={26} color={Brand.primarySoft} />
                  )}
                </View>
                <View style={styles.text}>
                  <Text style={styles.title}>{c.title}</Text>
                  <Text style={styles.small}>{`${c.issuer.name} · ${c.college.name}`}</Text>
                </View>
                <Badge label={CERT_STATUS[c.status].label} tone={CERT_STATUS[c.status].tone} />
              </View>
              {c.description ? <Text style={styles.body}>{c.description}</Text> : null}
            </Card>
            {c.status === 'revoked' ? <Notice tone="error" text={`The college revoked this certificate${c.revokedAt ? ` on ${dayText(c.revokedAt)}` : ''}.`} /> : null}
            <View style={styles.facts}>
              <DetailLine label="Issued to" value={c.student.username ? `${c.student.name} (@${c.student.username})` : c.student.name} />
              <DetailLine label="Type" value={KINDS[c.kind].label} />
              <DetailLine label="Issued on" value={dayOf(c.issuedOn)} />
              <DetailLine label="Credential ID" value={c.credentialId} copyable />
            </View>
            <Text style={styles.small}>Anyone can check this credential ID on Ruxstar to see it’s real.</Text>
            {c.student.username ? (
              <TextLink label={`Open ${c.student.name}’s profile`} onPress={() => router.push({ pathname: '/(customer)/user/[id]', params: { id: c.student.username! } })} />
            ) : null}
          </>
        ) : null}
      </AsyncBoundary>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', gap: Spacing.three, alignItems: 'flex-start' },
  logo: { width: 52, height: 52, borderRadius: Radius.md, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: Brand.bg },
  text: { flex: 1, gap: 2 },
  title: { ...Typography.heading, color: Brand.text },
  body: { ...Typography.body, color: Brand.text },
  small: { ...Typography.caption, color: Brand.textMuted },
  facts: { gap: Spacing.three, paddingHorizontal: Spacing.one },
});
