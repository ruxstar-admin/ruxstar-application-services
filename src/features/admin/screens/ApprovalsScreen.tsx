import { useRef, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SegmentedTabs } from '@/components/ui/SegmentedTabs';
import { Skeleton } from '@/components/ui/Skeleton';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePaginated } from '@/hooks/use-paginated';
import { IdempotentAttempt } from '@/lib/api-client';
import { formatDateTime } from '@/lib/dates';
import { Feedback } from '@/lib/haptics';
import { timeAgo } from '@/lib/time';
import { AdminService } from '@/services/admin-service';
import type { Approval } from '@/types/admin';
import { useAccess } from '../access';
import { Card, ListFooter, Note, ReasonSheet, Row, consoleStyles, errorText } from '../components/parts';
import { MODULE_LABEL } from '../labels';
import { approvalLabel, fieldLabel, fieldValue, isNew, shownChanges } from '../lib/approvals';

type Status = Approval['status'];

const TABS = [
  { key: 'pending', label: 'Waiting' },
  { key: 'approved', label: 'Approved' },
  { key: 'rejected', label: 'Rejected' },
] as const satisfies readonly { key: Status; label: string }[];
const EMPTY = { pending: 'Nothing is waiting for approval.', approved: 'Nothing approved yet.', rejected: 'Nothing rejected yet.' };

function Request({ a, onDecided }: { a: Approval; onDecided: (a: Approval) => void }) {
  const token = useAuthToken();
  const { catalog } = useAccess();
  const [rejecting, setRejecting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const key = useRef(new IdempotentAttempt());
  const names = { modules: MODULE_LABEL, catalog };

  const decide = async (approve: boolean, note?: string) => {
    setBusy(true);
    setError(null);
    try {
      const done = await AdminService.decideApproval(token, a.id, approve, note, key.current.keyFor(`${approve} ${note ?? ''}`));
      key.current.settle();
      Feedback.success();
      setRejecting(false);
      onDecided(done);
    } catch (err) {
      Feedback.error();
      key.current.settle(err);
      setRejecting(false);
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <Row
        name={a.askedBy.name}
        title={approvalLabel(a, MODULE_LABEL)}
        subtitle={`Asked by ${a.askedBy.name || 'a team member'} · ${timeAgo(a.askedAt)}`}
        right={a.status === 'pending' ? null : <Badge label={a.status === 'approved' ? 'Approved' : 'Rejected'} tone={a.status === 'approved' ? 'success' : 'error'} />}
      />
      <View style={styles.detail}>
        {shownChanges(a).map((c) => (
          <View key={c.field}>
            <Text style={consoleStyles.muted}>{fieldLabel(c.field)}</Text>
            <Text style={styles.value}>
              {isNew(a) ? '' : `${fieldValue(c.field, c.from, names)} → `}
              <Text style={styles.strong}>{fieldValue(c.field, c.to, names)}</Text>
            </Text>
          </View>
        ))}
        <Note>{a.reason}</Note>
        {a.decidedBy && a.decidedAt ? (
          <Text style={consoleStyles.muted}>
            {`${a.status === 'approved' ? 'Approved' : 'Rejected'} by ${a.decidedBy.name || 'a team member'}, ${formatDateTime(a.decidedAt)}${a.note ? `: ${a.note}` : ''}`}
          </Text>
        ) : null}
        {error ? <ErrorBanner message={error} /> : null}
        {a.canDecide ? (
          <>
            <PrimaryButton label="Approve" onPress={() => decide(true)} loading={busy && !rejecting} />
            <PrimaryButton label="Reject" variant="outline" onPress={() => setRejecting(true)} disabled={busy} />
          </>
        ) : a.status === 'pending' ? (
          <Text style={consoleStyles.muted}>Someone else has to decide this one.</Text>
        ) : null}
      </View>
      <ReasonSheet
        visible={rejecting}
        title="Reject this change?"
        prompt="Why are you rejecting it?"
        placeholder="The person who asked will read this."
        confirmLabel="Reject"
        loading={busy}
        onConfirm={(note) => decide(false, note)}
        onCancel={() => setRejecting(false)}
      />
    </Card>
  );
}

function List({ status, onDecided }: { status: Status; onDecided: (message: string) => void }) {
  const token = useAuthToken();
  const list = usePaginated((cursor) => AdminService.approvals(token, status, cursor));

  if (list.loading) {
    return (
      <View style={consoleStyles.skeletons}>
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} height={140} radius={14} />
        ))}
      </View>
    );
  }
  if (list.error && list.items.length === 0) {
    return <EmptyState icon="cloud-offline-outline" title="Could not load approvals" message={errorText(list.error)} actionLabel="Try again" onAction={list.retry} />;
  }
  return (
    <FlatList
      data={list.items}
      keyExtractor={(a) => a.id}
      contentContainerStyle={consoleStyles.list}
      refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={Brand.primarySoft} />}
      onEndReached={list.loadMore}
      onEndReachedThreshold={0.5}
      ListEmptyComponent={<EmptyState icon="checkmark-done-outline" title={EMPTY[status]} />}
      ListFooterComponent={<ListFooter list={list} />}
      renderItem={({ item }) => (
        <Request
          a={item}
          onDecided={(done) => {
            onDecided(done.status === 'approved' ? 'Approved. The change is made.' : 'Rejected. Nothing changed.');
            list.setItems((items) => items.filter((x) => x.id !== done.id));
          }}
        />
      )}
    />
  );
}

/** Sensitive changes staff asked for. Someone other than the person who asked decides. */
export function ApprovalsScreen() {
  const router = useRouter();
  const [status, setStatus] = useState<Status>('pending');
  const [done, setDone] = useState<string | null>(null);
  return (
    <SafeAreaView style={styles.container}>
      <View style={consoleStyles.pad}>
        <ScreenHeader title="Approvals" onBack={() => router.back()} />
        <Text style={consoleStyles.muted}>When staff give access, change commission or delivery settings, make or change a Ruxstar coupon, correct a business’s details, or release held money, a second person decides here.</Text>
        <SegmentedTabs options={TABS} value={status} onChange={setStatus} />
        {done ? <Note>{done}</Note> : null}
      </View>
      <List key={status} status={status} onDecided={setDone} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Brand.bg },
  detail: { gap: Spacing.two, paddingTop: Spacing.two },
  value: { ...Typography.body, color: Brand.text },
  strong: { ...Typography.bodyStrong, color: Brand.text },
});
