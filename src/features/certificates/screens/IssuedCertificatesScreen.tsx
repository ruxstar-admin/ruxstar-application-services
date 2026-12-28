import { useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Badge } from '@/components/ui/Badge';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { EmptyState } from '@/components/ui/EmptyState';
import { ListRow } from '@/components/ui/ListRow';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { errorText } from '@/features/events/lib/messages';
import { PersonRow } from '@/features/institutions/components/PersonRow';
import { dayText, sentence } from '@/features/institutions/lib/institution';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePaginated } from '@/hooks/use-paginated';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { CertificateService } from '@/services/certificate-service';
import type { CertificateStatus, IssuedCertificate, RecordKind } from '@/types/certificate';
import { RevokeSheet } from '../components/RevokeSheet';
import { CERT_STATUS, certificateLine } from '../lib/certificates';
import { KIND_OPTIONS, KINDS } from '../lib/records';

type Filter = CertificateStatus | 'all';
type KindFilter = RecordKind | 'all';

const KIND_FILTERS: { key: KindFilter; label: string }[] = [{ key: 'all', label: 'All kinds' }, ...KIND_OPTIONS];

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'valid', label: 'Valid' },
  { key: 'revoked', label: 'Revoked' },
];

const lines = (c: IssuedCertificate): (string | null)[] => [
  `${KINDS[c.kind].label}: ${c.title}`,
  certificateLine(c),
  `Credential ID ${c.credentialId}`,
  c.status === 'revoked' ? sentence(`Revoked${c.revokedAt ? ` on ${dayText(c.revokedAt)}` : ''}`, c.revokeReason) : c.shown ? 'Delivered · on their profile' : 'Delivered',
];

function IssuedList({ institutionId, filter, kind, top }: { institutionId: string; filter: Filter; kind: KindFilter; top: React.ReactElement }) {
  const router = useRouter();
  const token = useAuthToken();
  const list = usePaginated((cursor) =>
    CertificateService.issued(token, institutionId, { status: filter === 'all' ? undefined : filter, kind: kind === 'all' ? undefined : kind }, cursor),
  );
  useRefetchOnFocus(list.refresh);
  const { setItems } = list;
  const [revoking, setRevoking] = useState<IssuedCertificate | null>(null);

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
            onPress={() => router.push({ pathname: '/(customer)/community/college/[id]/certificates/[recordId]', params: { id: institutionId, recordId: item.id } })}
            actions={
              item.status === 'valid' ? (
                <View style={styles.action}>
                  <PrimaryButton
                    label="Revoke"
                    variant="outline"
                    onPress={() => setRevoking(item)}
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
            <EmptyState icon="cloud-offline-outline" title="Could not load the records" message={errorText(list.error)} actionLabel="Try again" onAction={list.retry} />
          ) : (
            <EmptyState icon="ribbon-outline" title={filter === 'revoked' ? 'None revoked' : 'No records yet'} message="Records you issue to its students show up here." />
          )
        }
        onEndReached={list.loadMore}
        onEndReachedThreshold={0.5}
        ListFooterComponent={list.loadingMore ? <ActivityIndicator color={Brand.primarySoft} style={styles.footer} /> : null}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={Brand.primarySoft} />}
      />
      <RevokeSheet
        institutionId={institutionId}
        record={revoking}
        onDone={(after) => {
          setItems((prev) => prev.map((c) => (c.id === after.id ? after : c)).filter((c) => filter === 'all' || c.status === filter));
          setRevoking(null);
        }}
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
  const [kind, setKind] = useState<KindFilter>('all');

  const top = (
    <View style={styles.block}>
      <Text style={styles.lead}>Give its students, now or before, a certificate, marksheet, achievement or academic review. Anyone can check it by its credential ID; the student chooses who sees the rest.</Text>
      <ListRow icon="add-circle-outline" title="Issue a record" subtitle="Certificate, marksheet, achievement or review" onPress={() => router.push({ pathname: '/(customer)/community/college/[id]/certificates/issue', params: { id } })} />
      <ListRow
        icon="business-outline"
        title="Issuers"
        subtitle="Its departments and clubs that give certificates"
        onPress={() => router.push({ pathname: '/(customer)/community/college/[id]/certificates/issuers', params: { id } })}
      />
      <View style={styles.chips}>
        <ChoiceChips options={KIND_FILTERS} value={kind} onChange={setKind} />
        <ChoiceChips options={FILTERS} value={filter} onChange={setFilter} secondary />
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.top}>
        <ScreenHeader title="Certificates and records" onBack={() => router.back()} />
      </View>
      <IssuedList key={`${filter}-${kind}`} institutionId={id} filter={filter} kind={kind} top={top} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Brand.bg },
  top: { paddingHorizontal: Spacing.three },
  list: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.five, gap: Spacing.three, flexGrow: 1 },
  block: { gap: Spacing.three },
  chips: { marginHorizontal: -Spacing.three, gap: Spacing.two },
  action: { flex: 1 },
  footer: { paddingVertical: Spacing.three },
  lead: { ...Typography.body, color: Brand.textMuted },
});
