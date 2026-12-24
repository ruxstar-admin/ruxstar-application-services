import { useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Badge } from '@/components/ui/Badge';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { EmptyState } from '@/components/ui/EmptyState';
import { ListRow } from '@/components/ui/ListRow';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ReasonSheet } from '@/components/ui/ReasonSheet';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { errorText } from '@/features/events/lib/messages';
import { PersonRow } from '@/features/institutions/components/PersonRow';
import { dayText, sentence } from '@/features/institutions/lib/institution';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePaginated } from '@/hooks/use-paginated';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { withActionKey } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { CertificateService } from '@/services/certificate-service';
import type { CertificateStatus, IssuedCertificate } from '@/types/certificate';
import { CERT_STATUS, certificateLine } from '../lib/certificates';

type Filter = CertificateStatus | 'all';

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'valid', label: 'Valid' },
  { key: 'revoked', label: 'Revoked' },
];

const lines = (c: IssuedCertificate): (string | null)[] => [
  c.title,
  certificateLine(c),
  `Credential ID ${c.credentialId}`,
  c.status === 'revoked' ? sentence(`Revoked${c.revokedAt ? ` on ${dayText(c.revokedAt)}` : ''}`, c.revokeReason) : c.shown ? 'On their profile' : null,
];

function IssuedList({ institutionId, filter, top }: { institutionId: string; filter: Filter; top: React.ReactElement }) {
  const router = useRouter();
  const token = useAuthToken();
  const list = usePaginated((cursor) => CertificateService.issued(token, institutionId, { status: filter === 'all' ? undefined : filter }, cursor));
  useRefetchOnFocus(list.refresh);
  const { setItems } = list;
  const [revoking, setRevoking] = useState<IssuedCertificate | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const revoke = async (reason: string) => {
    if (!revoking) return;
    setBusy(true);
    setFailure(null);
    try {
      const after = await withActionKey('certificate-revoke', { id: revoking.id, reason }, (idempotencyKey) =>
        CertificateService.revoke(token, institutionId, revoking.id, reason, { idempotencyKey }),
      );
      Feedback.success();
      setItems((prev) => prev.map((c) => (c.id === after.id ? after : c)).filter((c) => filter === 'all' || c.status === filter));
      setRevoking(null);
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <FlatList
        data={list.items}
        keyExtractor={(c) => c.id}
        renderItem={({ item }) => (
          <PersonRow
            person={item.student}
            lines={lines(item)}
            right={<Badge label={CERT_STATUS[item.status].label} tone={CERT_STATUS[item.status].tone} />}
            onPress={item.student.username ? () => router.push({ pathname: '/(customer)/user/[id]', params: { id: item.student.username! } }) : undefined}
            actions={
              item.status === 'valid' ? (
                <View style={styles.action}>
                  <PrimaryButton
                    label="Revoke"
                    variant="outline"
                    onPress={() => {
                      setFailure(null);
                      setRevoking(item);
                    }}
                  />
                </View>
              ) : undefined
            }
          />
        )}
        ListHeaderComponent={top}
        ListEmptyComponent={
          list.loading ? (
            <ActivityIndicator color={Brand.primarySoft} style={styles.footer} />
          ) : list.error ? (
            <EmptyState icon="cloud-offline-outline" title="Could not load the certificates" message={errorText(list.error)} actionLabel="Try again" onAction={list.retry} />
          ) : (
            <EmptyState icon="ribbon-outline" title={filter === 'revoked' ? 'None revoked' : 'No certificates yet'} message="Certificates you issue to its students show up here." />
          )
        }
        onEndReached={list.loadMore}
        onEndReachedThreshold={0.5}
        ListFooterComponent={list.loadingMore ? <ActivityIndicator color={Brand.primarySoft} style={styles.footer} /> : null}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={Brand.primarySoft} />}
      />
      <ReasonSheet
        visible={!!revoking}
        title="Revoke this certificate?"
        message={`It leaves ${revoking?.student.name ?? 'their'}’s profile, and checks of ${revoking?.credentialId ?? 'its credential ID'} say it was revoked. It can’t be undone; issue a new one instead.`}
        prompt="Why?"
        placeholder="For example, issued to the wrong student"
        confirmLabel="Revoke"
        loading={busy}
        failure={failure}
        onConfirm={(reason) => void revoke(reason)}
        onCancel={() => setRevoking(null)}
      />
    </>
  );
}

/** The certificates an institution issued, for its representatives: issuing, its issuers, and revoking. */
export function IssuedCertificatesScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [filter, setFilter] = useState<Filter>('all');

  const top = (
    <View style={styles.block}>
      <Text style={styles.lead}>Give its students, now or before, a certificate anyone can check by its credential ID. They choose whether to show it on their profile.</Text>
      <ListRow icon="add-circle-outline" title="Issue a certificate" onPress={() => router.push({ pathname: '/(customer)/community/college/[id]/certificates/issue', params: { id } })} />
      <ListRow
        icon="business-outline"
        title="Issuers"
        subtitle="Its departments and clubs that give certificates"
        onPress={() => router.push({ pathname: '/(customer)/community/college/[id]/certificates/issuers', params: { id } })}
      />
      <View style={styles.chips}>
        <ChoiceChips options={FILTERS} value={filter} onChange={setFilter} secondary />
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.top}>
        <ScreenHeader title="Certificates" onBack={() => router.back()} />
      </View>
      <IssuedList key={filter} institutionId={id} filter={filter} top={top} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Brand.bg },
  top: { paddingHorizontal: Spacing.three },
  list: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.five, gap: Spacing.three, flexGrow: 1 },
  block: { gap: Spacing.three },
  chips: { marginHorizontal: -Spacing.three },
  action: { flex: 1 },
  footer: { paddingVertical: Spacing.three },
  lead: { ...Typography.body, color: Brand.textMuted },
});
