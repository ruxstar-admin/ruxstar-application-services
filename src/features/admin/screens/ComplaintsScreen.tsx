import { useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SegmentedTabs } from '@/components/ui/SegmentedTabs';
import { Skeleton } from '@/components/ui/Skeleton';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { TOPIC_LABEL } from '@/features/stays/lib/complaints';
import { momentText } from '@/features/stays/lib/stays';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePaginated } from '@/hooks/use-paginated';
import { ConsoleStaysService } from '@/services/stays-service';
import type { ComplaintStatus } from '@/types/stays';
import { useCan } from '../access';
import { Card, ListFooter, consoleStyles, errorText } from '../components/parts';

const STATUSES = [
  { key: 'open', label: 'Waiting' },
  { key: 'resolved', label: 'Answered' },
] as const;

function Results({ status, propertyId }: { status: ComplaintStatus; propertyId?: string }) {
  const router = useRouter();
  const token = useAuthToken();
  const canProperty = useCan('businesses.view');
  const list = usePaginated((cursor) => ConsoleStaysService.complaints(token, status, propertyId, cursor));

  if (list.loading) {
    return (
      <View style={consoleStyles.skeletons}>
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} height={110} radius={14} />
        ))}
      </View>
    );
  }
  if (list.error && list.items.length === 0) {
    return <EmptyState icon="cloud-offline-outline" title="Could not load complaints" message={errorText(list.error)} actionLabel="Try again" onAction={list.retry} />;
  }
  return (
    <FlatList
      data={list.items}
      keyExtractor={(c) => c.id}
      contentContainerStyle={consoleStyles.list}
      refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={Brand.primarySoft} />}
      onEndReached={list.loadMore}
      onEndReachedThreshold={0.5}
      ListEmptyComponent={<EmptyState icon="shield-checkmark-outline" title={status === 'open' ? 'No complaints waiting for an answer' : 'Nothing answered yet'} />}
      ListFooterComponent={<ListFooter list={list} />}
      renderItem={({ item: c }) => (
        <Card>
          <View style={styles.head}>
            <View style={styles.flex}>
              <Text style={styles.name}>{`${TOPIC_LABEL[c.topic]} · ${c.property.name}`}</Text>
              <Text style={consoleStyles.muted}>{`${c.tenant.name} · ${c.room} · #${c.orderNo} · ${momentText(c.at)}`}</Text>
            </View>
            <Badge label={c.status === 'open' ? 'Waiting' : 'Answered'} tone={c.status === 'open' ? 'warning' : 'success'} />
          </View>
          <Text style={styles.body} selectable>{`“${c.text}”`}</Text>
          {c.reply ? <Text style={consoleStyles.muted}>{`Property: ${c.reply}${c.resolvedAt ? ` · ${momentText(c.resolvedAt)}` : ''}`}</Text> : null}
          {canProperty ? <TextLink label="Open the property" onPress={() => router.push({ pathname: '/(admin)/property/[id]', params: { id: c.property.id } })} /> : null}
        </Card>
      )}
    />
  );
}

/** Problems tenants reported while living at a PG or hostel. The property answers; staff only watch. */
export function ComplaintsScreen({ propertyId }: { propertyId?: string }) {
  const router = useRouter();
  const [status, setStatus] = useState<ComplaintStatus>('open');
  return (
    <SafeAreaView style={styles.container}>
      <View style={consoleStyles.pad}>
        <ScreenHeader title="Hostel complaints" onBack={() => router.back()} />
      </View>
      <View style={styles.controls}>
        <Text style={consoleStyles.muted}>
          {propertyId ? 'Complaints at this property. The property answers them.' : 'What tenants report while they live there, like no water. The property answers them.'}
        </Text>
        <SegmentedTabs options={STATUSES} value={status} onChange={setStatus} />
      </View>
      <Results key={status} status={status} propertyId={propertyId} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Brand.bg },
  controls: { gap: Spacing.two, paddingHorizontal: Spacing.three, paddingBottom: Spacing.two },
  flex: { flex: 1, gap: 2 },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.three },
  name: { ...Typography.bodyStrong, fontSize: 16, color: Brand.text },
  body: { ...Typography.body, fontSize: 15, color: Brand.text },
});
