import { useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { EmptyState } from '@/components/ui/EmptyState';
import { ReasonSheet } from '@/components/ui/ReasonSheet';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SegmentedTabs } from '@/components/ui/SegmentedTabs';
import { Skeleton } from '@/components/ui/Skeleton';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { Card } from '@/features/coaching/components/Parts';
import { errorText } from '@/features/events/lib/messages';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePaginated } from '@/hooks/use-paginated';
import { withActionKey } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { StaysDeskService } from '@/services/stays-service';
import type { Complaint, ComplaintStatus } from '@/types/stays';
import { TOPIC_LABEL } from '../lib/complaints';
import { momentText } from '../lib/stays';

const STATUSES = [
  { key: 'open', label: 'To answer' },
  { key: 'resolved', label: 'Answered' },
] as const;

function List({ propertyId, status }: { propertyId: string; status: ComplaintStatus }) {
  const router = useRouter();
  const token = useAuthToken();
  const list = usePaginated((cursor) => StaysDeskService.complaints(token, propertyId, status, cursor));
  const [answering, setAnswering] = useState<Complaint | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const answer = async (reply: string) => {
    if (!answering) return;
    setBusy(true);
    setFailure(null);
    try {
      await withActionKey('stay-complaint-answer', { id: answering.id, reply }, (idempotencyKey) => StaysDeskService.answerComplaint(token, answering.id, reply, { idempotencyKey }));
      Feedback.success();
      setAnswering(null);
      list.refresh();
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  if (list.loading) {
    return (
      <View style={styles.skeletons}>
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} height={110} radius={18} />
        ))}
      </View>
    );
  }
  if (list.error && !list.items.length) return <EmptyState icon="cloud-offline-outline" title="Could not load problems" message={errorText(list.error)} actionLabel="Try again" onAction={list.retry} />;
  return (
    <>
      <FlatList
        data={list.items}
        keyExtractor={(c) => c.id}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={Brand.primarySoft} />}
        onEndReached={list.loadMore}
        onEndReachedThreshold={0.5}
        ListFooterComponent={list.loadingMore ? <ActivityIndicator color={Brand.primarySoft} /> : null}
        ListEmptyComponent={
          <EmptyState icon="checkmark-circle-outline" title={status === 'open' ? 'Nothing to answer' : 'Nothing answered yet'} message="Problems tenants report while they live here show up here." />
        }
        renderItem={({ item: c }) => (
          <Card>
            <Text style={styles.strong}>{TOPIC_LABEL[c.topic]}</Text>
            <Text style={styles.text}>{c.text}</Text>
            <Text style={styles.muted}>{`${c.tenant.name} · ${c.room} · ${momentText(c.at)}`}</Text>
            {c.reply ? <Text style={styles.muted}>{`Your answer: ${c.reply}`}</Text> : null}
            <View style={styles.links}>
              {c.status === 'open' ? (
                <TextLink
                  label="Answer"
                  onPress={() => {
                    setFailure(null);
                    setAnswering(c);
                  }}
                />
              ) : null}
              <TextLink muted label="Open the reservation" onPress={() => router.push({ pathname: '/(customer)/stays-desk/order/[id]', params: { id: c.reservationId } })} />
            </View>
          </Card>
        )}
      />
      <ReasonSheet
        visible={!!answering}
        title="Answer the tenant"
        message={answering ? `“${answering.text}”` : undefined}
        prompt="What you did about it"
        placeholder="Like “The pump is fixed, water is back”"
        confirmLabel="Send answer"
        loading={busy}
        failure={failure}
        onConfirm={(reply) => void answer(reply)}
        onCancel={() => setAnswering(null)}
      />
    </>
  );
}

/** Problems tenants reported while living at a property, for the owner and the team who see reservations. */
export function DeskComplaintsScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [status, setStatus] = useState<ComplaintStatus>('open');
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <ScreenHeader title="Tenant problems" onBack={() => router.back()} />
        <SegmentedTabs options={STATUSES} value={status} onChange={setStatus} />
      </View>
      <List key={status} propertyId={id} status={status} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Brand.bg },
  header: { paddingHorizontal: Spacing.three, gap: Spacing.three, paddingBottom: Spacing.three },
  list: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.five, gap: Spacing.three, flexGrow: 1 },
  skeletons: { gap: Spacing.three, paddingHorizontal: Spacing.three },
  strong: { ...Typography.bodyStrong, fontSize: 15, color: Brand.text },
  text: { ...Typography.body, fontSize: 15, color: Brand.text },
  muted: { ...Typography.caption, fontSize: 14, color: Brand.textMuted },
  links: { flexDirection: 'row', gap: Spacing.four },
});
